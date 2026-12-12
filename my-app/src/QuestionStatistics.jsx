export default function QuestionStatistics({questions=[], test, result}) {
 return <section style={{textAlign:"left",width:"100%",boxSizing:"border-box",padding:16,margin:"12px 0",border:"1px solid #e8dff0",borderRadius:12}}>
 <h3 style={{margin:"0 0 8px",fontSize:16}}>Правильные ответы студентов</h3>
 <p style={{fontSize:13,color:"#80748e"}}>Последняя завершённая попытка каждого студента.</p>
 {!questions.length && <p>Недостаточно данных</p>}
 {(test?.questions || questions).map((q,i)=><div key={q.id} style={{marginTop:14}}>
 <div style={{display:"flex",justifyContent:"space-between",gap:16,alignItems:"baseline",fontSize:14}}><span>{i+1}. {q.text}</span><b style={{color:"#68199a",whiteSpace:"nowrap",fontSize:14}}>{questions.find(s=>Number(s.id)===Number(q.id))?.percentage == null?"Нет данных":questions.find(s=>Number(s.id)===Number(q.id)).percentage+"%"}</b></div>
 {result && <p style={{color:result.answers?.find(a=>Number(a.questionId)===Number(q.id))?.isCorrect?"#39845a":"#c44356"}}>{result.answers?.find(a=>Number(a.questionId)===Number(q.id)) ? (result.answers.find(a=>Number(a.questionId)===Number(q.id)).isCorrect?"Ваш ответ верный":"Ваш ответ неверный") : "Ответ не сохранён"}</p>}{q.percentage!=null && <div style={{height:6,background:"#eee7f4",borderRadius:6,marginTop:7}}><div style={{height:"100%",width:q.percentage+"%",borderRadius:6,background:q.percentage<50?"#c44356":q.percentage<80?"#b88620":"#39845a"}}/></div>}
 </div>)}
 </section>;
}
