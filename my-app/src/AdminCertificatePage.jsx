import {useEffect,useState} from "react";
import {useSearchParams} from "react-router-dom";
import api from "./api";
import Breadcrumbs from "./Breadcrumbs";
import ProfileCertificates from "./ProfileCertificates";
import "./AccountPages.css";
import "./AdminDashboard.css";
export default function AdminCertificatePage(){
 const [params,setParams]=useSearchParams();
 const issued=params.get("tab")==="issued";
 const target=params.get("userId"),courseId=params.get("courseId");
 const [users,setUsers]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
 const load=async()=>{try{const {data}=await api.get("/admin/users");setUsers(data.users||[]);}catch(e){setError(e.response?.data?.message||"Не удалось загрузить заявки");}finally{setLoading(false);}};
 useEffect(()=>{load();},[]);
 const rows=users.flatMap(u=>(u.enrollments||[]).filter(e=>e.course&&e.status==="completed").map(e=>({u,e,certificate:(u.certificates||[]).find(c=>c.courseId===e.courseId)})));
 const pending=rows.filter(({e,certificate})=>e.certificateRequestedAt&&!certificate&&!e.course.isDeleted);
 const visible=target?rows.filter(({u,e})=>String(u.id)===target&&String(e.courseId)===courseId):pending;
 const issue=async(u,e)=>{setBusy(true);setError("");try{const {data}=await api.post("/certificates/admin/"+u.id+"/"+e.courseId+"/issue",{});setNotice("Сертификат успешно сформирован и отправлен студенту.");await load();}catch(err){setError(err.response?.data?.message||"Не удалось выдать сертификат");}finally{setBusy(false);}};
 const save=async(u,form)=>{setBusy(true);setError("");try{await api.patch("/admin/users/"+u.id+"/certificate-names",form);await load();setNotice("Имя сохранено");}catch(err){setError(err.response?.data?.message||"Не удалось сохранить имя");}finally{setBusy(false);}};
 return <main className="admin-page"><div className="admin-container"><Breadcrumbs items={[{label:"Администрирование",to:"/admin"},{label:"Сертификаты"}]}/><section className="account-panel" style={{marginTop:18,width:"100%",boxSizing:"border-box"}}><h1>Сертификаты</h1><div style={{display:"flex",gap:8,flexWrap:"wrap",margin:"20px 0"}}><button className={!issued?"account-primary":"account-secondary"} onClick={()=>setParams({})}>Ожидают выдачи ({pending.length})</button><button className={issued?"account-primary":"account-secondary"} onClick={()=>setParams({tab:"issued"})}>Выданные сертификаты</button></div>{error&&<div className="account-message error">{error}</div>}{notice&&<div className="account-message success">{notice}</div>}{issued?<ProfileCertificates adminPage/>:loading?<p>Загрузка…</p>:<>{target&&<button className="account-secondary" onClick={()=>setParams({})}>Все заявки</button>}{!visible.length&&<div className="account-empty">{target?"Заявка не найдена":"Нет заявок на выдачу"}</div>}{visible.map(({u,e,certificate})=><article key={e.id} className="admin-user-detail"><h2>{u.nickname||u.email}</h2><p>{u.email}</p><h3>{e.course.title}</h3>{certificate?<p className="account-paid">Сертификат выдан · № {certificate.certificateNumber}</p>:<><form className="account-form" onSubmit={event=>{event.preventDefault();const f=new FormData(event.currentTarget);save(u,{certificateNameRu:f.get("ru"),certificateNameEn:f.get("en")});}}><div className="account-field"><label>Имя и фамилия на русском</label><input name="ru" defaultValue={u.certificateNameRu||""} required maxLength={160}/></div><div className="account-field"><label>Имя и фамилия на английском</label><input name="en" defaultValue={u.certificateNameEn||""} required maxLength={160}/></div><button className="account-secondary" disabled={busy}>Сохранить изменения имени</button></form><div style={{marginTop:16}}>{e.course.isDeleted?<p>Курс удалён</p>:e.certificateRequestedAt?<button className="account-primary" disabled={busy||!u.certificateNameRu||!u.certificateNameEn} onClick={()=>issue(u,e)}>{busy?"Формируем…":"Сформировать сертификат"}</button>:<p>Ожидается запрос преподавателя</p>}</div></>}</article>)}</>}</section></div></main>;
}
