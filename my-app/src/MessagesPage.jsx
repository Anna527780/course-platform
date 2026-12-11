import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import api from "./api";
import Avatar from "./Avatar";
import "./MessagesPage.css";
export default function MessagesPage(){
 const [threads,setThreads]=useState([]),[error,setError]=useState(""),[loading,setLoading]=useState(true);
 useEffect(()=>{let alive=true;const load=async()=>{try{const {data}=await api.get("/support/inbox");if(alive){setThreads((data.threads||[]).filter(t=>!/^\/messages\/support(?:\/|$)/.test(t.url||"")));setError("");}}catch(e){if(alive)setError(e.response?.data?.message||"Не удалось загрузить сообщения");}finally{if(alive)setLoading(false);}};load();const timer=setInterval(load,7000);return()=>{alive=false;clearInterval(timer);};},[]);
 return <main className="messages-page"><h1>Сообщения</h1><section className="messages-list">{error&&<p role="alert">{error}</p>}{loading?<p>Загрузка…</p>:!threads.length&&!error?<p>Диалогов пока нет.</p>:threads.map(t=><Link className="messages-row" key={t.key} to={t.url}><Avatar src={t.person?.avatar} size={48}/><div className="messages-person"><strong>{t.person?.nickname?.trim()||t.person?.email||"Пользователь"}</strong><small>{t.personRole ? `${t.personRole} · ${t.title}` : t.title}</small><span>{t.lastMessage||"Начать переписку"}</span></div><div className="messages-meta">{t.lastMessageAt&&<time>{new Date(t.lastMessageAt).toLocaleString("ru-RU",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})}</time>}{t.unreadCount>0&&<b>{t.unreadCount}</b>}</div></Link>)}</section></main>;
}
