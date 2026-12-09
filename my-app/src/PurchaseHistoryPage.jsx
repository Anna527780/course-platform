import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "./api";
import Breadcrumbs from "./Breadcrumbs";
import "./PurchaseHistoryPage.css";

const formatDate = (value) => new Date(value).toLocaleString("ru-RU", {
  day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit",
});

export default function PurchaseHistoryPage() {
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.get("/student/purchase-history")
      .then(({ data }) => { if (active) setPurchases(data.purchases || []); })
      .catch((err) => { if (active) setError(err.response?.data?.message || "Не удалось загрузить историю покупок"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return <main className="purchase-history-page">
    <div className="purchase-history-container">
      <Breadcrumbs items={[{ label: "Профиль", to: "/profile" }, { label: "История покупок" }]} />
      <header className="purchase-history-heading">
        <span className="purchase-history-eyebrow">ВАШИ ЗАКАЗЫ</span>
        <h1>История покупок</h1>
        <p>Здесь сохраняются подтверждённые покупки курсов.</p>
      </header>

      {error && <div className="purchase-history-error">{error}</div>}
      {loading ? <div className="purchase-history-state">Загружаем историю…</div> :
        purchases.length === 0 ? <section className="purchase-history-empty">
          <h2>Покупок пока нет</h2>
          <p>Когда вы приобретёте платный курс, информация о заказе появится здесь.</p>
          <Link to="/">Перейти в каталог</Link>
        </section> :
        <section className="purchase-history-list">
          {purchases.map((purchase) => <article className="purchase-history-card" key={purchase.id}>
            <div className="purchase-history-main">
              <div className="purchase-history-course">
                <h2>{purchase.course?.title || "Курс удалён"}</h2>
                {purchase.course?.category && <span>{purchase.course.category}</span>}
              </div>
              <div className="purchase-history-meta">
                <span>Заказ: <strong>{purchase.orderNumber}</strong></span>
                <span>Дата: <strong>{formatDate(purchase.paidAt)}</strong></span>
                <span>Способ оплаты: <strong>{purchase.paymentMethod}</strong></span>
              </div>
            </div>
            <div className="purchase-history-side">
              <strong className="purchase-history-amount">{Number(purchase.amount).toLocaleString("ru-RU")} {purchase.currency === "RUB" ? "руб." : purchase.currency}</strong>
              <span className="purchase-history-status">Оплачено</span>
              {purchase.course?.id && <Link to={"/learn/" + purchase.course.id}>Открыть курс</Link>}
            </div>
          </article>)}
        </section>
      }
      <p className="purchase-history-note">Все записи на этой странице относятся к демонстрационным платежам. Реальные денежные средства не списываются.</p>
    </div>
  </main>;
}
