import { useCallback,useEffect,useState } from "react";
import api from "./api";
import {useParams,useLocation} from "react-router-dom";
import Breadcrumbs from "./Breadcrumbs";
import "./AccountPages.css";

export default function AdminSupportPage(){
 const {userId}=useParams();
 const [threads,setThreads]=useState([]),[active,setActive]=useState(null),[messages,setMessages]=useState([]),[text,setText]=useState(""),[error,setError]=useState(""),[sending,setSending]=useState(false);
 const loadThreads=useCallback(async()=>{try{const {data}=await api.get("/support/admin/threads");setThreads(data.threads||[]);}catch(err){setError(err.response?.data?.message||"Не удалось загрузить обращения");}},[]);
 const loadMessages=useCallback(async(id)=>{try{const {data}=await api.get("/support/admin/threads/"+id);setMessages(data.messages||[]);setActive(data.user);setThreads(prev=>prev.map(t=>Number(t.id)===Number(id)?{...t,unreadCount:0}:t));window.dispatchEvent(new Event("messages-updated"));}catch(err){setError(err.response?.data?.message||"Не удалось открыть переписку");}},[]);
 useEffect(()=>{if(userId)loadMessages(userId);},[userId,loadMessages]);
 useEffect(()=>{loadThreads();const timer=setInterval(loadThreads,7000);return()=>clearInterval(timer);},[loadThreads]);
 useEffect(()=>{if(!active)return;const timer=setInterval(()=>loadMessages(active.id),5000);return()=>clearInterval(timer);},[active?.id,loadMessages]);
 const reply=async(e)=>{e.preventDefault();if(!text.trim()||!active)return;setSending(true);try{const {data}=await api.post("/support/admin/threads/"+active.id,{message:text.trim()});setMessages(p=>[...p,data.message]);setText("");await loadThreads();}catch(err){setError(err.response?.data?.message||"Не удалось отправить ответ");}finally{setSending(false);}};
 const returnTo = useLocation().state?.returnTo;
 const fromAdmin = returnTo === "/admin";
 return <main className="account-layout"><div style={{width:"100%"}}><Breadcrumbs items={[fromAdmin ? {label:"Администрирование",to:"/admin"} : returnTo === "/profile/notifications" ? {label:"Уведомления",to:returnTo} : {label:"Сообщения",to:"/messages"},{label:"Техподдержка"}]}/><section className="account-panel"><h1>Техподдержка</h1><p className="account-panel-subtitle">Обращения студентов и преподавателей.</p>{error&&<div className="account-message error">{error}</div>}<div className="admin-support-layout"><aside className="admin-support-threads">{threads.map(t=><button key={t.id} className={active?.id===t.id?"active":""} onClick={()=>loadMessages(t.id)}><strong>{t.nickname||t.email}</strong><small>{t.email}</small>{t.unreadCount>0&&<span>{t.unreadCount}</span>}</button>)}{threads.length===0&&<p className="account-empty">Обращений пока нет.</p>}</aside><div className="support-chat"><div className="admin-support-current">{active?active.email:"Выберите обращение"}</div><div className="support-chat-messages">{messages.map(m=><div key={m.id} className={"support-message "+(m.senderRole==="admin"?"support-from-admin":"support-from-user")}><span>{m.senderRole==="admin"?"Вы (администратор)":"Пользователь"}</span><p>{m.message}</p><small>{new Date(m.createdAt).toLocaleString("ru-RU")}</small></div>)}</div><form className="support-compose" onSubmit={reply}><textarea onKeyDown={event=>{if(event.key==="Enter"&&!event.shiftKey&&!event.nativeEvent.isComposing){event.preventDefault();if(!event.repeat && active && !sending && text.trim())event.currentTarget.form?.requestSubmit();}}} rows={3} value={text} onChange={e=>setText(e.target.value)} placeholder="Ответ пользователю…" disabled={!active}/><button className="account-primary" disabled={!active||sending||!text.trim()}>{sending?"Отправляем…":"Ответить"}</button></form></div></div></section></div></main>;
}
