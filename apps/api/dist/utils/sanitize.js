"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sanitizeRichText = sanitizeRichText;
exports.stripHtml = stripHtml;
exports.makeExcerpt = makeExcerpt;
exports.plainText = plainText;
const sanitize_html_1 = __importDefault(require("sanitize-html"));
const SANITIZE_OPTIONS = {
    allowedTags: [
        "p", "br", "hr", "h1", "h2", "h3", "h4", "h5", "h6",
        "strong", "b", "em", "i", "u", "s", "mark", "small", "sub", "sup",
        "ul", "ol", "li", "blockquote", "pre", "code",
        "a", "img", "figure", "figcaption",
        "table", "thead", "tbody", "tfoot", "tr", "th", "td",
        "span", "div", "iframe",
    ],
    allowedAttributes: {
        a: ["href", "name", "target", "rel", "title"],
        img: ["src", "alt", "title", "width", "height", "loading"],
        iframe: ["src", "width", "height", "allowfullscreen", "title", "loading", "frameborder"],
        "*": ["class", "id", "dir", "lang"],
        th: ["colspan", "rowspan"],
        td: ["colspan", "rowspan"],
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesByTag: { img: ["http", "https"] },
    allowedIframeHostnames: ["www.youtube.com", "youtube.com", "player.vimeo.com"],
};
function sanitizeRichText(html) {
    return (0, sanitize_html_1.default)(html, SANITIZE_OPTIONS);
}
function stripHtml(html) {
    return (0, sanitize_html_1.default)(html, { allowedTags: [], allowedAttributes: {} })
        .replace(/\s+/g, " ")
        .trim();
}
function makeExcerpt(content, maxLength = 180) {
    const text = stripHtml(content);
    if (text.length <= maxLength)
        return text;
    return `${text.slice(0, maxLength).trimEnd()}…`;
}
function plainText(value) {
    return (0, sanitize_html_1.default)(value, { allowedTags: [], allowedAttributes: {} }).trim();
}
//# sourceMappingURL=sanitize.js.map