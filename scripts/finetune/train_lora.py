"""
OTESTAT UTKAST. Har aldrig körts. Läs docs/egen-modell.md först.

LoRA-finjustering av en öppen instruktionsmodell på exporten från
scripts/export-training.ts: en JSONL per organisation med {input, output, meta}
och system.txt med analysens systemprompt.

    python -I scripts/finetune/train_lora.py \
        --data training-export --base Qwen/Qwen2.5-7B-Instruct --out lora-out [--qlora]

Kräver en GPU för rimliga tider. Biblioteken i requirements.txt. API:erna i
transformers, peft och trl ändras mellan versioner; kontrollera mot de
versioner som installeras.
"""

import argparse
import glob
import json
import os
import random


def load_records(data_dir, only_reviewed):
    records = []
    for path in sorted(glob.glob(os.path.join(data_dir, "*.jsonl"))):
        with open(path, encoding="utf-8") as f:
            for line in f:
                if not line.strip():
                    continue
                r = json.loads(line)
                if only_reviewed and not r["meta"]["reviewed"]:
                    continue
                records.append(r)
    return records


def to_messages(record, system):
    # Samma form som vid körning: systemprompt, analysens indata, analysen som JSON.
    return {
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": record["input"]},
            {"role": "assistant", "content": json.dumps(record["output"], ensure_ascii=False)},
        ],
        "call_id": record["meta"]["call_id"],
    }


def split(records, eval_share, seed):
    # Dela per samtal, så att samma samtal aldrig hamnar både i träning och utvärdering.
    random.Random(seed).shuffle(records)
    n_eval = max(1, int(len(records) * eval_share))
    return records[n_eval:], records[:n_eval]


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--data", default="training-export")
    p.add_argument("--base", default="Qwen/Qwen2.5-7B-Instruct")
    p.add_argument("--out", default="lora-out")
    p.add_argument("--only-reviewed", action="store_true")
    p.add_argument("--eval-share", type=float, default=0.15)
    p.add_argument("--seed", type=int, default=42)
    p.add_argument("--epochs", type=float, default=2)
    p.add_argument("--lr", type=float, default=2e-4)
    p.add_argument("--rank", type=int, default=16)
    p.add_argument("--max-len", type=int, default=8192)
    p.add_argument("--qlora", action="store_true", help="Basen i 4 bitar (bitsandbytes, NVIDIA)")
    a = p.parse_args()

    with open(os.path.join(a.data, "system.txt"), encoding="utf-8") as f:
        system = f.read()
    records = load_records(a.data, a.only_reviewed)
    if len(records) < 50:
        raise SystemExit(f"Bara {len(records)} exempel. Samla fler innan träning; se docs/egen-modell.md.")
    train, held_out = split(records, a.eval_share, a.seed)

    # De utelämnade samtalen sparas så att utvärderingen (evaluate.py) körs på samma samtal.
    os.makedirs(a.out, exist_ok=True)
    with open(os.path.join(a.out, "held_out.jsonl"), "w", encoding="utf-8") as f:
        for r in held_out:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")

    # Importerna här, så att delningen ovan går att köra utan GPU-bibliotek.
    import torch
    from datasets import Dataset
    from peft import LoraConfig
    from transformers import AutoModelForCausalLM, AutoTokenizer
    from trl import SFTConfig, SFTTrainer

    tokenizer = AutoTokenizer.from_pretrained(a.base)
    model_kwargs = {"torch_dtype": torch.bfloat16}
    if a.qlora:
        from transformers import BitsAndBytesConfig

        model_kwargs["quantization_config"] = BitsAndBytesConfig(
            load_in_4bit=True,
            bnb_4bit_quant_type="nf4",
            bnb_4bit_compute_dtype=torch.bfloat16,
            bnb_4bit_use_double_quant=True,
        )
    model = AutoModelForCausalLM.from_pretrained(a.base, **model_kwargs)

    peft_config = LoraConfig(
        r=a.rank,
        lora_alpha=a.rank * 2,
        lora_dropout=0.05,
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
        task_type="CAUSAL_LM",
    )

    train_ds = Dataset.from_list([to_messages(r, system) for r in train])
    eval_ds = Dataset.from_list([to_messages(r, system) for r in held_out])

    config = SFTConfig(
        output_dir=a.out,
        num_train_epochs=a.epochs,
        learning_rate=a.lr,
        per_device_train_batch_size=1,
        gradient_accumulation_steps=8,
        gradient_checkpointing=True,
        bf16=True,
        logging_steps=10,
        eval_strategy="epoch",
        save_strategy="epoch",
        max_length=a.max_len,
        # Träna bara på analysen (assistentens svar), inte på transkriptet.
        assistant_only_loss=True,
        seed=a.seed,
    )
    trainer = SFTTrainer(
        model=model,
        args=config,
        train_dataset=train_ds,
        eval_dataset=eval_ds,
        processing_class=tokenizer,
        peft_config=peft_config,
    )
    trainer.train()
    trainer.save_model(os.path.join(a.out, "adapter"))
    print(f"Klart. Adaptern i {a.out}/adapter, utelämnade samtal i {a.out}/held_out.jsonl.")


if __name__ == "__main__":
    main()
