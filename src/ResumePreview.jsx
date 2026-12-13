import React from 'react';
import { PAGE } from './resume-document.js';

function Line({ line }) {
  return <g className={line.kind === 'contact' ? 'resume-contact' : undefined} data-kind={line.kind} data-section={line.sectionKey} data-section-title={line.sectionTitle} data-block={line.blockId} data-detail={line.detailKey}>
    {line.segments.map((segment, index) => {
      const text = <text x={segment.x} y={segment.baseline} fontSize={segment.size} fontWeight={segment.bold ? 700 : 400} fontStyle={segment.italic ? 'italic' : 'normal'} fill={`#${segment.color}`} textLength={segment.width || undefined} lengthAdjust="spacingAndGlyphs" xmlSpace="preserve">{segment.text}</text>;
      return segment.href ? <a key={index} href={segment.href} target={segment.href.startsWith('http') ? '_blank' : undefined} rel={segment.href.startsWith('http') ? 'noopener noreferrer' : undefined}>
        <rect x={segment.x} y={line.top} width={segment.width} height={line.height} fill="transparent"/>{text}
        <line x1={segment.x} x2={segment.x + segment.width} y1={segment.baseline + 1.5} y2={segment.baseline + 1.5} stroke={`#${segment.color}`} strokeWidth=".3"/>
      </a> : <React.Fragment key={index}>{text}</React.Fragment>;
    })}
  </g>;
}

export default function ResumePreview({ document, pending, error, zoom }) {
  return <div className="document-preview" aria-busy={pending}>
    {error ? <div className="document-status" role="alert">Не удалось подготовить макет. Обновите страницу и попробуйте ещё раз.</div> : !document ? <div className="document-status">Подготавливаем резюме…</div> : <>
      {pending && <div className="document-updating" role="status">Обновляем предпросмотр…</div>}
      <div className="paper-stage">
        {document.pages.map((page, index) => <article className="document-sheet" key={index} aria-label={`Страница ${index + 1} из ${document.pages.length}`} style={{ width: `${zoom}%`, marginInline: zoom <= 100 ? 'auto' : 0 }}>
          <svg className="document-page" viewBox={`0 0 ${PAGE.width} ${PAGE.height}`} style={{ fontFamily: `"${document.family}"` }} role="group" aria-label={`Резюме: страница ${index + 1}`}>
            <rect width={PAGE.width} height={PAGE.height} fill="white"/>
            {page.images.map((image, i) => <image key={`photo-${i}`} className="document-photo" href={image.src} x={image.x} y={image.y} width={image.width} height={image.height} preserveAspectRatio="xMidYMid slice" aria-label="Фото для резюме"/>)}
            {page.lines.map(line => <Line key={line.id} line={line}/>)}
            {page.rules.map((rule, i) => <line key={`rule-${i}`} x1={PAGE.margin} x2={PAGE.width - PAGE.margin} y1={rule.y} y2={rule.y} stroke={`#${rule.color}`} strokeWidth=".5"/>)}
            <text x={PAGE.width / 2} y={PAGE.height - 22} textAnchor="middle" fontSize="8" fill="#999999">{index + 1}</text>
          </svg>
        </article>)}
      </div>
      <div className="document-page-count">{document.pages.length === 1 ? '1 страница' : `Страниц: ${document.pages.length}`} · A4 · Макет PDF</div>
    </>}
  </div>;
}
