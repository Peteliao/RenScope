import { Modal } from './Modal.js';

/**
 * 常驻「隐私与声明」：本地运行与存储、零外部请求（CSP connect-src 'none' 保证）、
 * 以及用途边界声明。
 */
export function PrivacyModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <Modal title="隐私与声明" onClose={onClose} wide>
      <h3 className="privacy-h3">一、运行与存储</h3>
      <ul className="privacy-list">
        <li>本应用为纯前端单页程序，全部排盘、干支、节气与神煞推算均在本机浏览器内完成。</li>
        <li>复盘记录存于本机浏览器的 IndexedDB（Dexie），不会上传、不会同步、不会离开本机。</li>
        <li>导出的 JSON 与 PNG 由浏览器本地生成并交由你自行保存；程序不读取任何外部文件。</li>
      </ul>

      <h3 className="privacy-h3">二、零外部网络请求</h3>
      <ul className="privacy-list">
        <li>页面以严格内容安全策略（CSP）运行：<code>default-src 'none'</code>、<code>connect-src 'none'</code>，从浏览器层面禁止一切网络连接。</li>
        <li>脚本以 <code>sha256-</code> 哈希白名单放行，不使用 <code>'unsafe-inline'</code>；字体与图片仅允许本地与内联数据。</li>
        <li>因此除首次打开本地文件本身外，静态加载与全部交互过程均不产生任何外部请求。</li>
      </ul>

      <h3 className="privacy-h3">三、用途声明</h3>
      <ul className="privacy-list">
        <li>本工具仅用于传统文化研究与自我复盘记录。</li>
        <li>所排课体、神煞与类象属传统术数文献的整理与再现，不构成医疗、法律、投资或其他专业建议。</li>
        <li>重要决策请以现实证据与专业意见为准；本工具不预测必然发生的结果。</li>
      </ul>
      <p className="hint">
        口径与来源：{''}
        {/*
          说明文本随口径版本更新：见 README 与「口径参数」面板中的 sources 字段。
        */}
        排盘口径、来源与版本随盘记录于哈希（pan.hash），可逐字复核。
      </p>
    </Modal>
  );
}
