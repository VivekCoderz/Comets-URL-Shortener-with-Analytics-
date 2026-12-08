// "On this page": links to the post's h2 headings (lib/blog tableOfContents()).
export default function TableOfContents({ items }) {
  return (
    <ol className="flex flex-col gap-2 text-sm leading-6">
      {items.map((item) => (
        <li key={item.id}>
          <a href={`#${item.id}`} className="block text-zinc-400 transition hover:text-orange-300">
            {item.text}
          </a>
        </li>
      ))}
    </ol>
  );
}
