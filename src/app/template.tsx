/** Varje sidbyte tonar in innehållet uppifrån och ned, block för block. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>
}
