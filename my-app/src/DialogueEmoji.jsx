import {useState} from "react";
const groups=[
["Смайлы и люди","😀 😃 😄 😁 😆 😅 😂 🤣 😊 🙂 🙃 😉 😌 😍 🥰 😘 😋 😜 🤔 🤭 🤫 😎 🤓 🥳 😏 😒 😔 😢 😭 😤 😡 😱 😳 🥺 😴"],
["Жесты","👍 👎 👏 🙌 🤝 🙏 👋 ✌️ 👌 💪 🤞"],
["Символы","❤️ 💜 💙 💚 💛 💔 ✨ ⭐ 🔥 💯 ✅ ❌ ❗ ❓"],
["Предметы","🎉 🎁 🎈 🎂 ☕ 📚 💻 💡 📝 📎 🚀 🎯 🏆"],
["Природа","🐱 🐶 🐻 🦊 🐼 🌸 🌷 🌻 🌈 ☀️ 🌙"]
];
const stickers=["👍","❤️","😂","👏","🙏","🎉","😊","🔥","💡","✅","🚀","😎"];
const names={"😀":"улыбка радость","😂":"смех слезы","❤️":"сердце любовь","👍":"палец лайк хорошо","🙏":"спасибо просьба","🎉":"праздник поздравление","😊":"улыбка","🔥":"огонь","💡":"идея","✅":"готово галочка","🚀":"ракета","😎":"очки круто","😭":"плач грусть","😍":"любовь","🤔":"думаю","👏":"аплодисменты","📚":"книги учеба","💻":"компьютер","🐱":"кот кошка"};
export function Emoji({value}){
 const code=Array.from(value).filter(c=>c!=="\uFE0F").map(c=>c.codePointAt(0).toString(16)).join("-");
 return <img className="dialogue-emoji" alt={value} draggable={false} src={"https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64/"+code+".png"} onError={e=>{e.currentTarget.style.display="none";e.currentTarget.nextSibling.style.display="inline";}}/>;
}
export function EmojiGlyph({value}){return <span className="dialogue-emoji-glyph"><Emoji value={value}/><span style={{display:"none"}}>{value}</span></span>}
export function EmojiText({value}){return String(value).split(/(\p{Extended_Pictographic}\uFE0F?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*)/gu).map((part,i)=>/\p{Extended_Pictographic}/u.test(part)?<EmojiGlyph key={i} value={part}/>:part)}
export default function DialogueEmoji({onEmoji,onSticker,disabled}){
 const [tab,setTab]=useState("emoji"),[query,setQuery]=useState(""),[category,setCategory]=useState(-1);
 const visible=groups.filter((g,i)=>category===-1||i===category).map(([title,items])=>[title,items.split(" ").filter(e=>!query.trim()||e.includes(query.trim())||(names[e]||title).toLowerCase().includes(query.toLowerCase().trim()))]).filter(g=>g[1].length);
 return <div className="dialogue-emoji-panel" role="dialog" aria-label="Эмодзи и стикеры">
 <div className="dialogue-emoji-tabs"><button type="button" className={tab==="emoji"?"active":""} onClick={()=>setTab("emoji")}>Эмодзи</button><button type="button" className={tab==="sticker"?"active":""} onClick={()=>setTab("sticker")}>Стикеры</button></div>
 {tab==="emoji"?<><input className="dialogue-emoji-search" placeholder="Поиск эмодзи" value={query} onChange={e=>setQuery(e.target.value)}/><div className="dialogue-emoji-categories"><button type="button" onClick={()=>setCategory(-1)} className={category===-1?"active":""}>Все</button>{groups.map(([title,items],i)=><button type="button" key={title} title={title} aria-label={title} className={category===i?"active":""} onClick={()=>setCategory(i)}><EmojiGlyph value={items.split(" ")[0]}/></button>)}</div><div className="dialogue-emoji-scroll">{visible.length?visible.map(([title,items])=><section key={title}><h4>{title}</h4><div className="dialogue-emoji-grid">{items.map(e=><button type="button" key={e} title={names[e]||e} onClick={()=>onEmoji(e)}><EmojiGlyph value={e}/></button>)}</div></section>):<p>Ничего не найдено</p>}</div></>:<div className="dialogue-emoji-scroll"><h4>Большие эмодзи</h4><div className="dialogue-large-grid">{stickers.map(e=><button type="button" key={e} disabled={disabled} onClick={event=>onSticker(event,e)}><EmojiGlyph value={e}/></button>)}</div></div>}
 </div>
}
