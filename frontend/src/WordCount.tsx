type WordCountProps = {
  text: string;
};

export function WordCount({ text }: WordCountProps) {
  const trimmedText = text.trim();
  const count = trimmedText ? trimmedText.split(/\s+/u).length : 0;

  return (
    <small className="text-word-count">
      {count.toLocaleString()} {count === 1 ? "word" : "words"}
    </small>
  );
}
