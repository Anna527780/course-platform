import Avatar from "./Avatar";
import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import api from "./api";
import Breadcrumbs from "./Breadcrumbs";
import ProfileSidebar from "./ProfileSidebar";
import { certificateSvg, downloadCertificate } from "./certificateExport";
import "./AccountPages.css";

const DeletedCourseLabel = () => <span style={{display:"inline-block",marginLeft:8,padding:"3px 8px",borderRadius:4,background:"#e9e7eb",color:"#625d68",fontSize:12,fontWeight:500}}>Курс удалён</span>;

const previewUrl = (certificate, language) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(certificateSvg(certificate, language));

export default function ProfileCertificates({ adminPage = false }) {
  const [user, setUser] = useState(null);
  const [form, setForm] = useState({ certificateNameRu: "", certificateNameEn: "" });
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [selectedCourse, setSelectedCourse] = useState(null);
  const isAdmin = user?.role === "admin";
  const visibleCertificates = certificates.filter(c => !isAdmin || [c.recipientNameRu,c.recipientNameEn,c.certificateNumber,c.courseTitle,c.student?.email].join(" ").toLowerCase().includes(search.trim().toLowerCase()));
  const groups = Array.from(visibleCertificates.reduce((map, c) => {
    const key = c.courseId;
    if (!map.has(key)) map.set(key, { id: key, title: c.courseTitle, deleted: !c.course || c.course.isDeleted === true, certificates: [] });
    map.get(key).certificates.push(c);
    return map;
  }, new Map()).values());
  const activeGroup = groups.find(g => g.id === selectedCourse);
  const load = async () => {
    try {
      const profile = await api.get("/auth/profile");
      const result = await api.get(profile.data.user.role === "admin" ? "/certificates/admin/all" : "/certificates");
      setUser(profile.data.user);
      setForm({ certificateNameRu: profile.data.user.certificateNameRu || "", certificateNameEn: profile.data.user.certificateNameEn || "" });
      setCertificates(result.data.certificates || []);
    } catch (err) { setError(err.response?.data?.message || "Не удалось загрузить сертификаты"); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const save = async (event) => {
    event.preventDefault(); setSaving(true); setError(""); setSuccess("");
    try { const { data } = await api.put("/certificates/names", form); setSuccess(data.message); }
    catch (err) { setError(err.response?.data?.message || "Не удалось сохранить имя"); }
    finally { setSaving(false); }
  };

  const download = async (certificate, language, format) => {
    const key = certificate.id + language + format; setBusy(key); setError("");
    try { await downloadCertificate(certificate, language, format); }
    catch { setError("Не удалось подготовить файл. Попробуйте ещё раз."); }
    finally { setBusy(""); }
  };

  return <main className={adminPage?"":"account-layout"}><div style={{width:"100%"}}>
    {!adminPage && <Breadcrumbs items={[{label:"Профиль",to:"/profile"},{label:"Сертификаты"}]}/>}
    <div className="account-layout" style={{margin:"18px 0 0",padding:0,maxWidth:adminPage?"none":undefined}}>
      {!adminPage && <ProfileSidebar user={user}/>}
      <section className="account-panel" style={adminPage?{width:"100%",padding:0,boxShadow:"none",minHeight:0}:undefined}>
        <h1>{isAdmin?"Выданные сертификаты":"Сертификаты"}</h1>
        <p className="account-panel-subtitle">{isAdmin?"Реестр всех выданных сертификатов платформы.":"Укажите имя и фамилию так, как они должны быть напечатаны в сертификате. После проверки завершённого курса администратор сформирует документы на двух языках."}</p>
        {error&&<div className="account-message error">{error}</div>}{success&&<div className="account-message success">{success}</div>}
        {loading?<div className="account-empty">Загружаем данные…</div>:<>
          {!isAdmin&&<><form className="account-form" onSubmit={save}>
            <div className="account-field"><label htmlFor="certificateNameRu">Фамилия и имя на русском языке</label><input id="certificateNameRu" maxLength={160} value={form.certificateNameRu} onChange={e=>setForm(p=>({...p,certificateNameRu:e.target.value}))} placeholder="Например, Иванова Анна" required/></div>
            <div className="account-field"><label htmlFor="certificateNameEn">First and last name in English</label><input id="certificateNameEn" maxLength={160} value={form.certificateNameEn} onChange={e=>setForm(p=>({...p,certificateNameEn:e.target.value}))} placeholder="For example, Anna Ivanova" required/></div>
            <button className="account-primary" disabled={saving}>{saving?"Сохраняем…":"Сохранить данные"}</button>
          </form>
          <div className="account-info" style={{marginTop:20}}>Пожалуйста, проверьте написание: эти данные будут использованы в готовых сертификатах. Изменение этих данных не меняет ранее выданные сертификаты. Если в готовом документе обнаружилась ошибка, напишите в техподдержку.</div></>}
          {isAdmin&&<input className="admin-user-search" value={search} onChange={e=>{setSearch(e.target.value);setSelectedCourse(null);}} placeholder="Поиск по имени, email, курсу или номеру"/>}
          <h2 style={{fontSize:20,margin:"32px 0 14px"}}>{isAdmin?"Всего выдано: "+certificates.length:"Мои сертификаты"}</h2>
          {isAdmin ? <div style={{display:"grid",gap:12}}>
            {selectedCourse===null ? (groups.length ? groups.map(g=><button key={g.id} type="button" className="account-secondary" style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:16,textAlign:"left",padding:"16px",width:"100%",whiteSpace:"normal"}} onClick={()=>setSelectedCourse(g.id)}><span><strong style={{display:"block",fontSize:16}}>{g.title}{g.deleted&&<DeletedCourseLabel/>}</strong><small style={{display:"block",marginTop:6,fontWeight:400}}>Выдано сертификатов: {g.certificates.length}</small></span><span aria-hidden="true">›</span></button>) : <p>Сертификаты не найдены.</p>) : <>
              <button type="button" className="account-secondary" style={{justifySelf:"start"}} onClick={()=>setSelectedCourse(null)}>Все курсы</button>
              <h3>{activeGroup?.title}{activeGroup?.deleted&&<DeletedCourseLabel/>}</h3>
              {(activeGroup?.certificates||[]).map(c=><article key={c.id} className="account-certificate" style={{padding:16}}>
                <div style={{display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}>
                  <Avatar src={c.student?.avatar} size={44}/>
                  <div style={{minWidth:0,overflowWrap:"anywhere"}}><strong>{c.recipientNameRu}</strong><p style={{margin:"4px 0",fontSize:14}}>{c.student?.email}</p><small>№ {c.certificateNumber} · {new Date(c.issuedAt).toLocaleDateString("ru-RU")}</small></div>
                </div>
                <div className="account-certificate-actions" style={{marginTop:12,display:"flex",flexWrap:"wrap",gap:12}}>
                  {["ru","en"].map(lang=><div key={lang}><strong>{lang==="ru"?"Русский":"English"}</strong>{["pdf","png"].map(format=><button key={format} type="button" className="account-secondary" disabled={!!busy} onClick={()=>download(c,lang,format)}>{busy===c.id+lang+format?"Готовим…":format.toUpperCase()}</button>)}</div>)}
                </div>
              </article>)}
            </>}
          </div> : visibleCertificates.length===0?<div className="account-empty"><h2>Пока нет сертификатов</h2><p>{isAdmin?"Нет сертификатов по заданным условиям.":"Когда вы завершите курс и администратор оформит сертификат, он появится здесь."}</p></div>:
            <div className="account-certificate-list">{visibleCertificates.map(c=><article className="account-certificate" key={c.id}>
              <div className="account-certificate-heading"><div><h3>{c.courseTitle}</h3>{isAdmin&&<p>{c.recipientNameRu} · {c.student?.email}</p>}<p>Выдан {new Date(c.issuedAt).toLocaleDateString("ru-RU")} · № {c.certificateNumber}</p></div><span className="account-paid">Выдан</span></div>
              <div className="account-certificate-previews"><img src={previewUrl(c,"ru")} alt="Сертификат на русском языке"/><img src={previewUrl(c,"en")} alt="Certificate in English"/></div>
              <div className="account-certificate-actions">
                {["ru","en"].map(lang=><div key={lang}><strong>{lang==="ru"?"Русский экземпляр":"English copy"}</strong><button type="button" className="account-secondary" disabled={!!busy} onClick={()=>download(c,lang,"png")}>{busy===c.id+lang+"png"?"Готовим…":"Скачать PNG"}</button><button type="button" className="account-secondary" disabled={!!busy} onClick={()=>download(c,lang,"pdf")}>{busy===c.id+lang+"pdf"?"Готовим…":"Скачать PDF"}</button></div>)}
              </div>
            </article>)}</div>}
        </>}
      </section>
    </div>
  </div></main>;
}
