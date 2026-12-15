import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "./api";
import Breadcrumbs from "./Breadcrumbs";
import "./DemoPaymentPage.css";

const methods = [
  { id: "card", title: "Банковская карта", description: "Visa, Mastercard, Белкарт", detail: "В реальной версии здесь откроется защищённая форма банка для ввода данных карты. Данные карты на этой демонстрационной странице не запрашиваются." },
  { id: "erip", title: "ЕРИП", description: "Оплата через интернет-банк или инфокиоск", detail: "В реальной версии здесь будут показаны код услуги и номер заказа для оплаты через ЕРИП. Сейчас платёж не отправляется." },
  { id: "wallet", title: "Электронный кошелёк", description: "Оплата через электронный платёжный сервис", detail: "В реальной версии произойдёт переход на страницу платёжного сервиса. В демонстрационном режиме внешнее подключение не выполняется." },
];

export default function DemoPaymentPage() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState(null);
  const [method, setMethod] = useState("card");
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.get("/student/courses/" + courseId)
      .then(({ data }) => {
        if (!active) return;
        if (data.enrollment) {
          navigate("/learn/" + courseId, { replace: true });
          return;
        }
        if (data.isInstructor) {
          navigate("/course/" + courseId, { replace: true });
          return;
        }
        if (!data.course || Number(data.course.price) <= 0) {
          navigate("/course/" + courseId, { replace: true });
          return;
        }
        setCourse(data.course);
      })
      .catch((err) => setError(err.response?.data?.message || "Не удалось загрузить данные курса"))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [courseId, navigate]);

  const confirmDemoPayment = async () => {
    setProcessing(true);
    setError("");
    try {
      await api.post("/student/courses/" + courseId + "/enroll", { demoPaymentConfirmed: true, paymentMethod: method });
      navigate("/learn/" + courseId, { replace: true, state: { demoPayment: true } });
    } catch (err) {
      setError(err.response?.data?.message || "Не удалось подтвердить демонстрационную оплату");
    } finally {
      setProcessing(false);
    }
  };

  if (loading) return <main className="demo-payment-page"><div className="demo-payment-state">Подготавливаем заказ…</div></main>;
  if (!course) return <main className="demo-payment-page"><div className="demo-payment-state"><h2>Не удалось открыть оплату</h2><p>{error || "Курс недоступен для покупки."}</p><Link to={"/course/" + courseId}>Вернуться к курсу</Link></div></main>;

  const selected = methods.find((item) => item.id === method);

  return <main className="demo-payment-page">
    <div className="demo-payment-container">
      <Breadcrumbs items={[{ label: "Каталог курсов", to: "/" }, { label: course.title, to: "/course/" + courseId }, { label: "Оплата" }]} />
      <header className="demo-payment-heading">
        <span className="demo-payment-eyebrow">ОФОРМЛЕНИЕ ЗАКАЗА</span>
        <h1>Оплата курса</h1>
        <p>Проверьте заказ и выберите удобный способ оплаты.</p>
      </header>

      <div className="demo-payment-layout">
        <section className="demo-payment-panel">
          <h2>Способ оплаты</h2>
          <div className="demo-payment-methods">
            {methods.map((item) => <button type="button" key={item.id} className={"demo-payment-method" + (method === item.id ? " selected" : "")} onClick={() => setMethod(item.id)} aria-pressed={method === item.id}>
              <span className="demo-payment-radio">{method === item.id ? "✓" : ""}</span>
              <span className="demo-payment-method-copy"><strong>{item.title}</strong><small>{item.description}</small></span>
            </button>)}
          </div>
          <div className="demo-payment-method-detail"><strong>{selected.title}</strong><p>{selected.detail}</p></div>
          {error && <div className="demo-payment-error">{error}</div>}
          <div className="demo-payment-actions">
            <Link className="demo-payment-back" to={"/course/" + courseId}>Вернуться к курсу</Link>
            <button type="button" className="demo-payment-confirm" disabled={processing} onClick={confirmDemoPayment}>{processing ? "Обрабатываем…" : "Подтвердить демо-оплату"}</button>
          </div>
        </section>

        <aside className="demo-payment-order">
          <h2>Ваш заказ</h2>
          <div className="demo-payment-course">
            {course.imageUrl ? <img src={(import.meta.env.VITE_API_URL || "https://course-platform-backend-k3j8.onrender.com/api").replace(/\/api\/?$/, "") + course.imageUrl} alt="" /> : <div className="demo-payment-course-placeholder" />}
            <div><strong>{course.title}</strong><small>{course.category || "Онлайн-курс"}</small></div>
          </div>
          <div className="demo-payment-price-row"><span>Стоимость курса</span><strong>{Number(course.price).toLocaleString("ru-RU")} руб.</strong></div>
          <div className="demo-payment-total"><span>Итого к оплате</span><strong>{Number(course.price).toLocaleString("ru-RU")} руб.</strong></div>
          <div className="demo-payment-notice"><strong>Демонстрационный режим</strong><p>Реальное списание денежных средств не выполняется. Подтверждение ниже имитирует успешную оплату и открывает доступ к учебным материалам.</p></div>
        </aside>
      </div>
    </div>
  </main>;
}
