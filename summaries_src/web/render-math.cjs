// stdin HTML -> stdout HTML, a \( \) és \[ \] képleteket KaTeX-szel előre lerenderelve.
const katex = require("katex");

const unescape = s => s
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", c => { input += c; });
process.stdin.on("end", () => {
  const errors = [];
  const out = input.replace(/\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)/g, (m, disp, inl) => {
    const tex = unescape(disp !== undefined ? disp : inl).trim();
    try {
      return katex.renderToString(tex, { displayMode: disp !== undefined, throwOnError: true, strict: "ignore" });
    } catch (e) {
      errors.push(`${e.message}  <<${tex.slice(0, 80)}>>`);
      return katex.renderToString(tex, { displayMode: disp !== undefined, throwOnError: false, strict: "ignore" });
    }
  });
  if (errors.length) process.stderr.write("KaTeX hibák:\n" + errors.join("\n") + "\n");
  process.stdout.write(out);
});
