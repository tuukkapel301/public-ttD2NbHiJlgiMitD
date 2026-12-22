type Props = {
  input: string;
  setInput: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
};

export default function ChatInput({ input, setInput, onSubmit }: Props) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault(); 

      onSubmit(e);
    }
  };
  return (
    <form onSubmit={onSubmit}>
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Say anything..."
        onKeyDown={handleKeyDown} 
      />
      <button type="submit">Send</button>
    </form>
  );
}
