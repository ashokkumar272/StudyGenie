import React, { useState } from "react";
import PropTypes from "prop-types";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { Copy, Check } from "lucide-react";
import "highlight.js/styles/github-dark.css";

// Strip `node` added by react-markdown so it isn't forwarded to DOM elements
function strip(props) {
  const rest = { ...props };
  delete rest.node;
  return rest;
}

const CodeBlock = ({ code, language, className, children, ...props }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy code:", err);
    }
  };

  return (
    <div className="my-4 w-full min-w-0 max-w-full overflow-hidden rounded-xl border border-gray-800 bg-[#0d1117]">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-1.5">
        <span className="text-xs text-gray-400">{language || "text"}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-gray-400 transition-colors hover:bg-white/10 hover:text-white"
          title="Copy code"
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className="m-0 overflow-x-auto px-4 py-3 text-[13px] leading-6 text-gray-100">
        <code className={`${className || ""} bg-transparent! p-0!`} {...strip(props)}>
          {children}
        </code>
      </pre>
    </div>
  );
};

CodeBlock.propTypes = {
  code: PropTypes.string.isRequired,
  language: PropTypes.string,
  className: PropTypes.string,
  children: PropTypes.node,
};

const components = {
  // <pre> is rendered by CodeBlock itself
  pre: ({ children }) => <>{children}</>,
  code: ({ className, children, ...props }) => {
    const cleanProps = strip(props);
    const text = String(children);
    const match = /language-(\w+)/.exec(className || "");
    const isBlock = Boolean(match) || text.includes("\n");
    if (!isBlock) {
      return (
        <code
          className="rounded-md bg-black/[0.06] px-1.5 py-0.5 font-mono text-[0.85em] text-gray-800"
          {...cleanProps}
        >
          {children}
        </code>
      );
    }
    return (
      <CodeBlock
        code={text.replace(/\n$/, "")}
        language={match ? match[1] : ""}
        className={className}
        {...cleanProps}
      >
        {children}
      </CodeBlock>
    );
  },
  h1: (p) => <h1 className="mb-3 mt-6 text-2xl font-semibold text-gray-900" {...strip(p)} />,
  h2: (p) => <h2 className="mb-3 mt-6 text-xl font-semibold text-gray-900" {...strip(p)} />,
  h3: (p) => <h3 className="mb-2 mt-5 text-lg font-semibold text-gray-900" {...strip(p)} />,
  h4: (p) => <h4 className="mb-2 mt-4 text-base font-semibold text-gray-900" {...strip(p)} />,
  p: (p) => <p className="mb-4 leading-7 text-gray-800 last:mb-0" {...strip(p)} />,
  ul: (p) => <ul className="mb-4 ml-5 list-disc space-y-1.5 text-gray-800 marker:text-gray-400" {...strip(p)} />,
  ol: (p) => <ol className="mb-4 ml-5 list-decimal space-y-1.5 text-gray-800 marker:text-gray-400" {...strip(p)} />,
  li: (p) => <li className="leading-7" {...strip(p)} />,
  blockquote: (p) => (
    <blockquote className="my-4 border-l-2 border-gray-300 pl-4 text-gray-600" {...strip(p)} />
  ),
  hr: () => <hr className="my-6 border-gray-200" />,
  strong: (p) => <strong className="font-semibold text-gray-900" {...strip(p)} />,
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-indigo-600 underline decoration-indigo-300 underline-offset-2 hover:decoration-indigo-600"
    >
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className="my-4 overflow-x-auto rounded-lg border border-gray-200 bg-white">
      <table className="min-w-full divide-y divide-gray-200 text-sm">{children}</table>
    </div>
  ),
  thead: (p) => <thead className="bg-gray-50" {...strip(p)} />,
  tbody: (p) => <tbody className="divide-y divide-gray-100" {...strip(p)} />,
  th: (p) => <th className="px-4 py-2 text-left font-medium text-gray-600" {...strip(p)} />,
  td: (p) => <td className="px-4 py-2 text-gray-800" {...strip(p)} />,
};

const MarkdownRenderer = ({ content, variant = "main" }) => (
  <div
    className={`w-full min-w-0 break-words ${
      variant === "panel" ? "text-[14px]" : "text-[15px]"
    }`}
  >
    <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]} components={components}>
      {content}
    </ReactMarkdown>
  </div>
);

MarkdownRenderer.propTypes = {
  content: PropTypes.string.isRequired,
  variant: PropTypes.oneOf(["main", "panel"]),
};

const MemoizedMarkdownRenderer = React.memo(MarkdownRenderer);
MemoizedMarkdownRenderer.displayName = "MarkdownRenderer";

export default MemoizedMarkdownRenderer;
