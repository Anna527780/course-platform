import { useCallback, useEffect, useState } from "react";
import api from "./api";
import Breadcrumbs from "./Breadcrumbs";
import ProfileSidebar from "./ProfileSidebar";

import "./AccountPages.css";

export default function ProfileSupport() {
  const [user,setUser]=useState(null),[messages,setMessages]=useState([]),[text,setText]=useState(""),[loading,setLoading]=useState(true),[sending,setSending]=useState(false),[error,setError]=useState("");
  const load=useCallback(async()=>{try{const [profile,result]=await Promise.all([api.get("/auth/profile"),api.get("/support/messages")]);setUser(profile.data.user);setMessages(result.data.messages||[]);}catch(err){setError(err.response?.data?.message||"Не удалось загрузить обращения");}finally{setLoading(false);}},[]);
  useEffect(()=>{load();const timer=setInterval(load,6000);return()=>clearInterval(timer);},[load]);
  const send=async(e)=>{e.preventDefault();if(!text.trim())return;setSending(true);setError("");try{const {data}=await api.post("/support/messages",{message:text.trim()});setMessages(p=>[...p,data.message]);setText("");}catch(err){setError(err.response?.data?.message||"Не удалось отправить сообщение");}finally{setSending(false);}};
  return <main className="account-layout"><div style={{width:"100%"}}><Breadcrumbs items={[{label:"Профиль",to:"/profile"},{label:"Техподдержка"}]}/><div className="account-layout" style={{margin:"18px 0 0",padding:0}}><ProfileSidebar user={user}/><section className="account-panel"><h1>Техподдержка</h1><p className="account-panel-subtitle">Задайте вопрос или сообщите о проблеме. Ответ администратора появится в этой переписке и в уведомлениях.</p>{error&&<div className="account-message error">{error}</div>}<div className="support-chat">
    <div className="support-chat-messages">{loading?<div className="account-empty">Загружаем переписку…</div>:messages.length===0?<div className="account-empty"><h2>Пока нет сообщений</h2><p>Напишите нам, если нужна помощь.</p></div>:messages.map(m=><div key={m.id} className={"support-message "+(m.senderRole==="admin"?"support-from-admin":"support-from-user")}><span>{m.senderRole==="admin"?"Техподдержка":"Вы"}</span><p>{m.message}</p><small>{new Date(m.createdAt).toLocaleString("ru-RU")}</small></div>)}</div>
    <form className="support-compose" onSubmit={send}><textarea onKeyDown={event=>{if(event.key==="Enter"&&!event.shiftKey&&!event.nativeEvent.isComposing){event.preventDefault();if(!event.repeat && !sending && text.trim())event.currentTarget.form?.requestSubmit();}}} value={text} maxLength={4000} onChange={e=>setText(e.target.value)} placeholder="Введите сообщение…" rows={3}/><button className="account-primary" disabled={sending||!text.trim()}>{sending?"Отправляем…":"Отправить"}</button></form>
  </div></section></div></div></main>;
}
