const a=o=>o.map(([e,l])=>`
        <tr>
          <td class="label">${e}</td>
          <td class="value">${l??"-"}</td>
        </tr>`).join("");function d({heading:o,subheading:e,rows:l,footer:i}){const t=window.open("","_blank","width=800,height=900");if(!t)return!1;const n=`
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${o}</title>
        <style>
          * { box-sizing: border-box; }
          body {
            font-family: -apple-system, "Segoe UI", Arial, sans-serif;
            color: #0F2E24;
            padding: 48px;
          }
          h1 {
            margin: 0 0 4px;
            font-size: 22px;
            color: #0F2E24;
          }
          p.subheading {
            margin: 0 0 32px;
            color: #5B7A70;
            font-size: 13px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
          }
          td {
            padding: 12px 0;
            border-bottom: 1px solid #E4EDE9;
            font-size: 14px;
          }
          td.label {
            color: #5B7A70;
            width: 40%;
          }
          td.value {
            font-weight: 600;
            text-align: right;
          }
          .footer {
            margin-top: 40px;
            font-size: 12px;
            color: #5B7A70;
            text-align: center;
          }
          @media print {
            body { padding: 24px; }
          }
        </style>
      </head>
      <body>
        <h1>${o}</h1>
        ${e?`<p class="subheading">${e}</p>`:""}
        <table>${a(l)}</table>
        ${`<p class="footer">${i}</p>`}
      </body>
    </html>
  `;return t.document.open(),t.document.write(n),t.document.close(),t.onload=()=>{t.focus(),t.print()},!0}export{d as p};
