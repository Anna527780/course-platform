export default function QuestionStatistics({ questions = [], test, result }) {
  const items = test?.questions || questions;
  return <section style={{textAlign:"left",width:"100%",boxSizing:"border-box",padding:20,margin:"16px 0",border:"1px solid #e8dff0",borderRadius:12}}>
    <h3 style={{margin:"0 0 8px",fontSize:18}}>{result ? "Разбор результатов теста" : "Статистика по вопросам"}</h3>
    <p style={{fontSize:13,color:"#80748e",lineHeight:1.6,margin:"0 0 16px"}}>Процент показывает долю студентов, правильно ответивших на вопрос в своей последней завершённой попытке. Учитываются только студенты, ответившие на этот вопрос.</p>
    {!items.length && <p>Недостаточно данных</p>}
    <div style={{display:"grid",gap:10}}>
      {items.map((q,i)=>{
        const percentage = questions.find(s=>Number(s.id)===Number(q.id))?.percentage;
        const answer = result?.answers?.find(a=>Number(a.questionId)===Number(q.id));
        const color = answer?.isCorrect ? "#28764a" : "#b63748";
        return <article key={q.id} style={{padding:14,border:"1px solid #e8dff0",borderRadius:10,background:"#faf8fc"}}>
          <div style={{display:"flex",alignItems:"flex-start",gap:10}}>
            <span style={{flexShrink:0,background:"#efe6f9",color:"#68199a",borderRadius:7,padding:"5px 8px",fontSize:12,fontWeight:700}}>{String(i+1).padStart(2,"0")}</span>
            <div style={{flex:1,minWidth:0,fontSize:14,fontWeight:600,lineHeight:1.5}}>{q.text}
              {result && <div style={{marginTop:7,fontSize:12,fontWeight:600,color:answer?color:"#80748e"}}>{answer ? (answer.isCorrect ? "✓ Ваш ответ верный" : "× Ваш ответ неверный") : "Ответ не сохранён"}</div>}
            </div>
          </div>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:8,marginTop:14,fontSize:12,color:"#80748e"}}>
            <span>Студенты, ответившие правильно</span>
            <strong style={{color:"#68199a",fontSize:14,whiteSpace:"nowrap"}}>{percentage == null ? "Нет данных" : percentage+"%"}</strong>
          </div>
          {percentage != null && <div role="progressbar" aria-label="Доля правильных ответов студентов" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Number(percentage)} style={{height:6,background:"#eae2f2",borderRadius:6,marginTop:7,overflow:"hidden"}}><div style={{height:"100%",width:Math.max(0,Math.min(100,Number(percentage)))+"%",borderRadius:6,background:"#7929ad"}}/></div>}
        </article>;
      })}
    </div>
  </section>;
}
