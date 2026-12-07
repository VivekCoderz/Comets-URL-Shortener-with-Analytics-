import RichText from "@/components/blog/RichText";

// The body of a blog post: one element per block (format in lib/blog/index.js).
// Headings get scroll-mt so the sticky header doesn't cover them when a
// table-of-contents link jumps to them.
export default function PostBody({ blocks }) {
  return (
    <div className="flex flex-col gap-5 text-[17px] leading-8 text-zinc-300">
      {blocks.map((block, index) => (
        <Block key={block.id ?? index} block={block} />
      ))}
    </div>
  );
}

function Block({ block }) {
  switch (block.type) {
    case "h2":
      return (
        <h2 id={block.id} className="mt-6 scroll-mt-24 text-2xl leading-tight font-bold text-white sm:text-[28px]">
          {block.text}
        </h2>
      );
    case "p":
      return (
        <p>
          <RichText text={block.text} />
        </p>
      );
    case "ul":
      return (
        <ul className="ml-5 flex list-disc flex-col gap-2 marker:text-orange-400">
          {block.items.map((item) => (
            <li key={item} className="pl-1">
              <RichText text={item} />
            </li>
          ))}
        </ul>
      );
    case "ol":
      return (
        <ol className="ml-5 flex list-decimal flex-col gap-2 marker:font-semibold marker:text-orange-400">
          {block.items.map((item) => (
            <li key={item} className="pl-1">
              <RichText text={item} />
            </li>
          ))}
        </ol>
      );
    case "tip":
      return (
        <aside className="rounded-2xl border border-orange-400/30 bg-orange-500/10 px-5 py-4 text-zinc-200">
          <p className="text-sm font-semibold tracking-wide text-orange-300 uppercase">Tip</p>
          <p className="mt-1">
            <RichText text={block.text} />
          </p>
        </aside>
      );
    case "table":
      // Wide tables scroll sideways on phones instead of squashing the text.
      return (
        <div className="overflow-x-auto rounded-2xl border border-white/10">
          <table className="w-full min-w-[560px] border-collapse text-left text-[15px] leading-6">
            <thead className="bg-white/5 text-white">
              <tr>
                {block.head.map((cell, index) => (
                  <th key={index} scope="col" className="px-4 py-3 font-semibold">
                    <RichText text={cell} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rowIndex) => (
                <tr key={rowIndex} className="border-t border-white/10 align-top">
                  {row.map((cell, index) => (
                    <td key={index} className={`px-4 py-3 ${index === 0 ? "font-medium text-white" : ""}`}>
                      <RichText text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    default:
      return null; // unknown block types are skipped (tests/blog.test.js checks there are none)
  }
}
