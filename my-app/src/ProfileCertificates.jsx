import { useEffect, useState } from "react";
import api from "./api";
import Breadcrumbs from "./Breadcrumbs";
import ProfileSidebar from "./ProfileSidebar";
import { certificateSvg, downloadCertificate } from "./certificateExport";
import "./AccountPages.css";

const previewUrl = (certificate, language) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(certificateSvg(certificate, language));

export default function ProfileCertificates() {
  const [user, setUser] = useState(null);
  const [form, setForm] = useState({ certificateNameRu: "", certificateNameEn: "" });
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const isAdmin = user?.role === "admin";
  const visibleCertificates = certificates.filter(c => !isAdmin || [c.recipientNameRu,c.recipientNameEn,c.certificateNumber,c.courseTitle,c.student?.email].join(" ").toLowerCase().includes(search.trim().toLowerCase()));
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

  return <main className="account-layout"><div style={{width:"100%"}}>
    <Breadcrumbs items={[{label:"Профиль",to:"/profile"},{label:"Сертификаты"}]}/>
    <div className="account-layout" style={{margin:"18px 0 0",padding:0}}>
      <ProfileSidebar user={user}/>
      <section className="account-panel">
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
          {isAdmin&&<input className="admin-user-search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Поиск по имени, email, курсу или номеру"/>}
          <h2 style={{fontSize:20,margin:"32px 0 14px"}}>{isAdmin?"Всего выдано: "+certificates.length:"Мои сертификаты"}</h2>
          {visibleCertificates.length===0?<div className="account-empty"><h2>Пока нет сертификатов</h2><p>{isAdmin?"Нет сертификатов по заданным условиям.":"Когда вы завершите курс и администратор оформит сертификат, он появится здесь."}</p></div>:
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
