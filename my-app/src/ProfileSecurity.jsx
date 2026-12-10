import { useEffect, useState } from "react";
import api from "./api";
import Breadcrumbs from "./Breadcrumbs";
import ProfileSidebar from "./ProfileSidebar";
import "./AccountPages.css";

export default function ProfileSecurity() {
  const [user,setUser]=useState(null);
  const [form,setForm]=useState({currentPassword:"",newPassword:"",confirmPassword:""});
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [success,setSuccess]=useState("");

  useEffect(()=>{api.get("/auth/profile").then(({data})=>setUser(data.user)).catch(err=>setError(err.response?.data?.message||"Не удалось загрузить профиль")).finally(()=>setLoading(false));},[]);
  const change=(e)=>{setForm(p=>({...p,[e.target.name]:e.target.value}));setError("");setSuccess("");};
  const submit=async(e)=>{
    e.preventDefault();setError("");setSuccess("");setSaving(true);
    try{
      const {data}=await api.patch("/auth/password",form);
      setSuccess(data.message);
      setForm({currentPassword:"",newPassword:"",confirmPassword:""});
    }catch(err){setError(err.response?.data?.message||"Не удалось изменить пароль");}
    finally{setSaving(false);}
  };
  return <main className="account-layout">
    <div style={{width:"100%"}}>
      <Breadcrumbs items={[{label:"Профиль",to:"/profile"},{label:"Безопасность"}]}/>
      {loading?<div className="account-panel">Загружаем настройки…</div>:<>
        <div className="account-layout" style={{margin:"18px 0 0",padding:0}}>
          <ProfileSidebar user={user}/>
          <section className="account-panel">
            <h1>Безопасность</h1>
            <p className="account-panel-subtitle">Управляйте паролем и следите за безопасностью своего аккаунта.</p>
            <h3 style={{fontSize:16,margin:"0 0 8px"}}>Изменение пароля</h3>
            <p className="account-panel-subtitle">Для смены пароля сначала подтвердите текущий. Используйте пароль длиной не менее 8 символов.</p>
            {error&&<div className="account-message error">{error}</div>}
            {success&&<div className="account-message success">{success}</div>}
            <form className="account-form" onSubmit={submit}>
              <div className="account-field"><label htmlFor="currentPassword">Текущий пароль</label><input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" value={form.currentPassword} onChange={change} required/></div>
              <div className="account-field"><label htmlFor="newPassword">Новый пароль</label><input id="newPassword" name="newPassword" type="password" autoComplete="new-password" minLength={8} value={form.newPassword} onChange={change} required/><small style={{color:"#887d93"}}>Не менее 8 символов.</small></div>
              <div className="account-field"><label htmlFor="confirmPassword">Повторите новый пароль</label><input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" minLength={8} value={form.confirmPassword} onChange={change} required/></div>
              <button className="account-primary" disabled={saving}>{saving?"Сохраняем…":"Изменить пароль"}</button>
            </form>
            <div className="account-info" style={{marginTop:24}}>
              <strong>Рекомендации по безопасности</strong><br/>
              Не используйте один пароль на разных сайтах, не передавайте его другим людям и выходите из аккаунта на общедоступных компьютерах.
            </div>
            <div className="account-info" style={{marginTop:12}}>
              <strong>Текущий аккаунт:</strong> {user?.email}<br/>
              <strong>Тип аккаунта:</strong> {user?.role==="admin"?"Администратор":user?.role==="teacher"?"Преподаватель":"Студент"}<br/>
              <strong>Дата регистрации:</strong> {user?.createdAt?new Date(user.createdAt).toLocaleDateString("ru-RU"):"—"}
            </div>
          </section>
        </div>
      </>}
    </div>
  </main>;
}
