export function Comment({ text }: { text: string | null }) {
  return text ? (
    <p className="max-w-prose typo-body break-words whitespace-pre-line text-foreground">{text}</p>
  ) : null
}
