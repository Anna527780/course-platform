import Avatar from "./Avatar";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "./api";
import Breadcrumbs from "./Breadcrumbs";
import "./TeacherCourseStudents.css";
export default function TeacherCourseStudents() {
 const { courseId }=useParams(); const [data,setData]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState("");
 const load=useCallback(async()=>{setLoading(true);setError("");try{const {data:result}=await api.get("/teacher/courses/"+courseId+"/students");setData(result);}catch(err){setError(err.response?.data?.message||"Не удалось загрузить студентов курса");}finally{setLoading(false);}},[courseId]);
 useEffect(()=>{load();},[load]);
 const sendMessage=async student=>{const message=window.prompt("Сообщение студенту "+student.name+":");if(message===null||!message.trim())return;setBusy("message-"+student.studentId);setError("");setNotice("");try{const {data:result}=await api.post("/teacher/courses/"+courseId+"/students/"+student.studentId+"/message",{message:message.trim()});setNotice(result.message);}catch(err){setError(err.response?.data?.message||"Не удалось отправить сообщение");}finally{setBusy("");}};
 const requestCertificate=async(student,checked)=>{if(!checked)return;setBusy("certificate-"+student.studentId);setError("");setNotice("");try{const {data:result}=await api.post("/teacher/courses/"+courseId+"/students/"+student.studentId+"/certificate-request");setNotice(result.message);await load();}catch(err){setError(err.response?.data?.message||"Не удалось запросить сертификат");}finally{setBusy("");}};
 if(loading)return <main className="teacher-page"><div className="teacher-state">Загружаем список студентов…</div></main>;
 if(!data)return <main className="teacher-page"><div className="teacher-state teacher-error"><p>{error||"Не удалось открыть страницу"}</p><button onClick={load}>Повторить</button><Link to="/teacher">В кабинет</Link></div></main>;
 return <main className="teacher-page"><div className="teacher-container"><Breadcrumbs items={[{label:"Кабинет преподавателя",to:"/teacher"},{label:data.course.title},{label:"Студенты"}]}/>
 <div className="teacher-heading"><div><span className="teacher-eyebrow">УСПЕВАЕМОСТЬ И ОБРАТНАЯ СВЯЗЬ</span><h1>Студенты курса</h1><p>{data.course.title}</p></div><Link className="teacher-secondary" to="/teacher">Назад к курсам</Link></div>
 {error&&<div className="teacher-alert">{error}</div>}{notice&&<div className="teacher-student-notice">{notice}</div>}
 {data.students.length===0?<div className="teacher-empty"><h3>Пока нет студентов</h3><p>Здесь появятся пользователи, записавшиеся на курс.</p></div>:
 <div className="teacher-students-list">{data.students.map(student=><article className="teacher-student-card" key={student.enrollmentId}>
 <div className="teacher-student-card-head"><div className="teacher-person"><Avatar src={student.avatar} size={48}/><div><h2>{student.name}</h2>{student.email !== student.name && <p>{student.email}</p>}</div></div><span className={"teacher-status "+(student.status==="completed"?"published":"")}>{student.status==="completed"?"Курс завершён":"Обучается"}</span></div>
 <div className="teacher-student-metrics"><div><strong>{student.progress}%</strong><span>Общий прогресс</span></div><div><strong>{student.completedLessons}/{student.totalLessons}</strong><span>Уроков завершено</span></div><div><strong>{student.passedTests}/{student.totalTests}</strong><span>Тестов сдано</span></div><div><strong>{student.averageScore===null?"—":student.averageScore+"%"}</strong><span>Средний результат</span></div><div><strong>{student.attemptsCount}</strong><span>Попыток тестов</span></div></div>
 <div className="teacher-student-progress"><span style={{width:student.progress+"%"}}/></div><div className="teacher-student-actions">
 <Link className="teacher-secondary" to={`/teacher/courses/${courseId}/students/${student.studentId}/chat`}>Открыть диалог{student.unreadMessages>0&&<span className="teacher-unread-badge">{student.unreadMessages>99?"99+":student.unreadMessages}</span>}</Link>
 {student.certificate?<span className="teacher-certificate-issued">Сертификат выдан · № {student.certificate.certificateNumber}</span>:<label className={"teacher-certificate-request "+(student.status!=="completed"||student.certificateRequestedAt?"disabled":"")}><input type="checkbox" checked={Boolean(student.certificateRequestedAt)} disabled={student.status!=="completed"||Boolean(student.certificateRequestedAt)||!!busy} onChange={event=>requestCertificate(student,event.target.checked)}/>Запросить выдачу сертификата</label>}
 {student.certificateRequestedAt&&!student.certificate&&<small className="teacher-requested-note">Запрос отправлен администратору. Ожидайте выдачи сертификата.</small>}</div>
 <small className="teacher-student-activity">Последняя активность: {student.lastActivity?new Date(student.lastActivity).toLocaleString("ru-RU"):"—"}</small></article>)}</div>}</div></main>;
}
