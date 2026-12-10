import { useEffect,useState } from "react";
import { Link } from "react-router-dom";
import api from "./api";
import Breadcrumbs from "./Breadcrumbs";
import ProfileSidebar from "./ProfileSidebar";
import "./AccountPages.css";

export default function ProfileSubscriptions(){
 const [user,setUser]=useState(null),[purchases,setPurchases]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState("");
 useEffect(()=>{
  Promise.all([api.get("/auth/profile"),api.get("/student/purchase-history")])
   .then(([profile,orders])=>{setUser(profile.data.user);setPurchases(orders.data.purchases||[]);})
   .catch(err=>setError(err.response?.data?.message||"Не удалось загрузить приобретённые курсы"))
   .finally(()=>setLoading(false));
 },[]);
 return <main className="account-layout">
  <div style={{width:"100%"}}>
   <Breadcrumbs items={[{label:"Профиль",to:"/profile"},{label:"Подписки и покупки"}]}/>
   <div className="account-layout" style={{margin:"18px 0 0",padding:0}}>
    <ProfileSidebar user={user}/>
    <section className="account-panel">
     <h1>Подписки и покупки</h1>
     <p className="account-panel-subtitle">Ваши платные курсы и доступ к приобретённым учебным материалам.</p>
     {error&&<div className="account-message error">{error}</div>}
     {loading?<div className="account-empty">Загружаем ваши покупки…</div>:
      purchases.length===0?<div className="account-empty"><h2>Пока нет приобретённых курсов</h2><p>После оформления демонстрационной покупки курс появится здесь. Бесплатные записи находятся в разделе «Мои курсы».</p><Link to="/">Перейти в каталог</Link></div>:
      <div className="account-purchase-list">{purchases.map(p=><article className="account-purchase" key={p.id}>
       <div><h3>{p.course?.title||"Курс удалён"}</h3><p>{p.course?.category||"Обучение"} · Покупка от {new Date(p.paidAt).toLocaleDateString("ru-RU")}</p><p style={{marginTop:6}}>Заказ № {p.orderNumber} · {p.paymentMethod}</p></div>
       <div className="account-purchase-side"><span className="account-paid">{Number(p.amount).toLocaleString("ru-RU")} {p.currency==="RUB"?"руб.":p.currency}</span><span className="account-access">Доступ предоставлен</span>{p.course?.id&&<Link to={"/learn/"+p.course.id}>Перейти к курсу</Link>}</div>
      </article>)}</div>}
     <div className="account-info" style={{marginTop:20}}>Платёжный модуль учебный: отображаемые покупки являются демонстрационными, реальные денежные средства не списываются. <Link to="/purchase-history" style={{color:"#7145a6",fontWeight:700}}>Открыть историю покупок</Link>.</div>
    </section>
   </div>
  </div>
 </main>;
}
