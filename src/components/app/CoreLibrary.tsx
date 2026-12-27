import {useState} from "react";
import {entries,searchLibrary,texts} from "@/lib/core-library";
export function CoreLibrary(){
  const [text,setText]=useState("");
  const visible=searchLibrary(text);
  return <div className="mt-3 space-y-2">
    <input type="search" aria-label="Search formulas and concepts" value={text} maxLength={80} placeholder="Search by subject, concept or unit"
      onChange={e=>setText(e.target.value)} className="w-full rounded-lg border bg-background p-3 text-base"/>
    <p className="text-muted-foreground" role="status">{visible.length} of {entries.length} references · Textbook links open online.</p>
    <div className="grid gap-2 sm:grid-cols-2">
      {visible.map(([title,detail,key])=><details key={title} className="rounded-xl border p-3 [overflow-wrap:anywhere]">
        <summary className="cursor-pointer font-medium">{title}</summary>
        <p className="my-2">{detail}</p>
        <a className="underline" href={"https://openstax.org/details/books/"+texts[key][2]} target="_blank" rel="noopener noreferrer">Further reading · {texts[key][1]}</a>
      </details>)}
    </div>
  </div>;
}
