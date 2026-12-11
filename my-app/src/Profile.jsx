import Avatar from "./Avatar";
import api from "./api";
import "./AvatarEditor.css";
import React, { useState, useEffect } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import "./AccountPages.css";

function AvatarEditor({ value, onChange }) {
  const [photo, setPhoto] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({x:0,y:0});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const frame = React.useRef(null);
  const drag = React.useRef(null);
  const fileInput = React.useRef(null);
  const clamp = (p,z) => {
    if (!photo) return p;
    const ratio = photo.width / photo.height;
    const x = (Math.max(1,ratio)*z-1)/2;
    const y = (Math.max(1,1/ratio)*z-1)/2;
    return {x:Math.max(-x,Math.min(x,p.x)),y:Math.max(-y,Math.min(y,p.y))};
  };
  const choose = async e => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    setError("");
    if (file.size > 20*1024*1024) { setError("Размер фотографии не должен превышать 20 МБ"); return; }
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.src = url; await img.decode();
      setPhoto({img,url,width:img.naturalWidth,height:img.naturalHeight}); setZoom(1); setPos({x:0,y:0});
    } catch { URL.revokeObjectURL(url); setError("Не удалось открыть фотографию. Выберите JPG, PNG или WebP."); }
  };
  useEffect(() => () => { if(photo) URL.revokeObjectURL(photo.url); }, [photo]);
  useEffect(() => {
    if (!photo) return;
    const key = e => { if(e.key === "Escape" && !busy) setPhoto(null); };
    window.addEventListener("keydown",key); return () => window.removeEventListener("keydown",key);
  }, [photo,busy]);
  const save = async () => {
    setBusy(true); setError("");
    try {
      const canvas = document.createElement("canvas"); canvas.width=canvas.height=512;
      const scale=512/Math.min(photo.width,photo.height)*zoom;
      const w=photo.width*scale,h=photo.height*scale;
      const ctx=canvas.getContext("2d"); ctx.fillStyle="#fff"; ctx.fillRect(0,0,512,512);
      ctx.drawImage(photo.img,(512-w)/2+pos.x*512,(512-h)/2+pos.y*512,w,h);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",0.9));
      if(!blob) throw new Error("Не удалось обработать фото");
      const form=new FormData(); form.append("avatar",blob,"avatar.jpg");
      const {data}=await api.post("/auth/profile/avatar",form);
      onChange(data.avatar); setPhoto(null);
    } catch(e) { setError(e.response?.data?.message || "Не удалось загрузить фотографию"); }
    finally {setBusy(false);}
  };
  return <div className="avatar-editor">
    <label className="avatar-editor-label">Фотография профиля</label>
    <div className="avatar-editor-row"><Avatar src={value} size={64}/><div className="avatar-editor-actions">
      <button type="button" onClick={()=>fileInput.current.click()}>Выбрать фотографию</button>
      {value && <button type="button" className="avatar-secondary" onClick={()=>onChange("")}>Удалить</button>}
    </div></div>
    <input ref={fileInput} type="file" accept="image/*" onChange={choose} hidden />
    {!photo && error && <p role="alert">{error}</p>}
    {photo && <div className="avatar-overlay" onClick={()=>!busy && setPhoto(null)}>
      <section className="avatar-dialog" role="dialog" aria-modal="true" aria-label="Редактирование фотографии" onClick={e=>e.stopPropagation()}>
        <h3>Редактирование фотографии</h3>
        <p>Переместите фото, чтобы выбрать нужную область.</p>
        <div className="avatar-crop" ref={frame}
          onPointerDown={e=>{if(busy)return; e.currentTarget.setPointerCapture(e.pointerId); drag.current={x:e.clientX,y:e.clientY,pos};}}
          onPointerMove={e=>{if(!drag.current)return; const d=drag.current, size=frame.current.clientWidth; setPos(clamp({x:d.pos.x+(e.clientX-d.x)/size,y:d.pos.y+(e.clientY-d.y)/size},zoom));}}
          onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null}>
          <img draggable={false} alt="" src={photo.url} style={{width:Math.max(1,photo.width/photo.height)*zoom*100+"%",height:Math.max(1,photo.height/photo.width)*zoom*100+"%",left:50+pos.x*100+"%",top:50+pos.y*100+"%"}}/>
        </div>
        <label className="avatar-zoom">Масштаб <input type="range" min="1" max="4" step="0.01" value={zoom} disabled={busy} onChange={e=>{const z=Number(e.target.value);setZoom(z);setPos(clamp(pos,z));}}/></label>
        {error && <p role="alert">{error}</p>}
        <div className="avatar-editor-actions"><button type="button" className="avatar-secondary" disabled={busy} onClick={()=>setPhoto(null)}>Отмена</button><button type="button" disabled={busy} onClick={save}>{busy?"Загрузка…":"Применить"}</button></div>
      </section>
    </div>}
  </div>;
}

const Profile = () => {
  const [userData, setUserData] = useState({
    nickname: "", // Теперь только ник
    email: "",
    bio: "",
    avatar: "",
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);

  // Загружаем данные с сервера при открытии страницы
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = localStorage.getItem("token");
        const response = await axios.get(
          "http://localhost:3000/api/auth/profile",
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        const user = response.data.user;
        setUserData(user);

        // Сохраняем имя (ник) в localStorage для шапки
        if (user.nickname) {
          localStorage.setItem("userName", user.nickname);
        } else if (user.email) {
          localStorage.setItem("userName", user.email);
        }
      } catch (err) {
        setError(
          "Не удалось загрузить данные профиля. Возможно, сессия истекла.",
        );
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setUserData((prev) => ({ ...prev, [name]: value }));
    setSaved(false);
  };

  const handleSave = async () => {
    try {
      const token = localStorage.getItem("token");
      await axios.put("http://localhost:3000/api/auth/profile", userData, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setSaved(true);
      window.dispatchEvent(new Event("profile-updated"));

      // Сохраняем имя (ник) в localStorage при успешном сохранении
      if (userData.nickname) {
        localStorage.setItem("userName", userData.nickname);
      } else if (userData.email) {
        localStorage.setItem("userName", userData.email);
      }

      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      alert(
        "Ошибка при сохранении профиля: " +
          (err.response?.data?.message || err.message),
      );
    }
  };

  if (loading)
    return (
      <div style={{ textAlign: "center", marginTop: "100px" }}>
        Загрузка профиля...
      </div>
    );
  if (error)
    return (
      <div style={{ textAlign: "center", marginTop: "100px", color: "red" }}>
        {error}
      </div>
    );

  return (
    <div
      className="profile-page"
      style={{
        display: "flex",
        gap: "30px",
        maxWidth: "1200px",
        margin: "40px auto",
        padding: "0 20px",
      }}
    >
      {/* ЛЕВОЕ МЕНЮ */}
      <div
        className="profile-sidebar"
        style={{
          width: "250px",
          backgroundColor: "white",
          borderRadius: "10px",
          padding: "20px",
          boxShadow: "0 2px 10px rgba(0,0,0,0.05)",
          height: "fit-content",
        }}
      >
        <div
          className="profile-sidebar-user"
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            borderBottom: "1px solid #eee",
            paddingBottom: "20px",
            marginBottom: "20px",
          }}
        >
          <Avatar src={userData.avatar} size={100}
            alt="Avatar"
            style={{
              width: "100px",
              height: "100px",
              borderRadius: "50%",
              objectFit: "cover",
              marginBottom: "15px",
              backgroundColor: "#eee",
            }}
          />
          <h3 style={{ margin: 0 }}>{userData.nickname || "Пользователь"}</h3>
          <p style={{ color: "#888", fontSize: "16px", margin: "5px 0" }}>
            {userData.role === "admin" ? "Администратор" : userData.role === "teacher" ? "Преподаватель" : "Студент"}
          </p>
        </div>

        <ul
          className="profile-nav"
          style={{
            listStyle: "none",
            padding: 0,
            margin: 0,
            display: "flex",
            flexDirection: "column",
            gap: "15px",
            color: "#555",
          }}
        >
          <li
            style={{ fontWeight: "bold", color: "#6a1b9a", cursor: "pointer" }}
          >
            Профиль
          </li>
          {userData.role !== "teacher" && userData.role !== "admin" && <li><Link to="/my-courses" style={{ color: "#6a1b9a", textDecoration: "none" }}>Мои курсы</Link></li>}
          <li><Link to="/profile/security" style={{ color: "#51445f", textDecoration: "none" }}>Безопасность</Link></li>
          <li><Link to="/profile/notifications" style={{ color: "#51445f", textDecoration: "none" }}>Уведомления</Link></li>
          {userData.role === "user" && <li><Link to="/profile/subscriptions" style={{ color: "#6a1b9a", textDecoration: "none", fontWeight: 600 }}>Подписки и покупки</Link></li>}
          {userData.role === "user" && <li><Link to="/profile/certificates" style={{ color: "#51445f", textDecoration: "none" }}>Сертификаты</Link></li>}
          {userData.role === "admin" && <li><Link to="/profile/certificates" style={{color:"#51445f",textDecoration:"none"}}>Выданные сертификаты</Link></li>}
          {userData.role === "admin" && <li><Link to="/admin/users" style={{color:"#51445f",textDecoration:"none"}}>Пользователи</Link></li>}
          {userData.role !== "admin" && <li><Link to="/profile/support" style={{ color: "#51445f", textDecoration: "none" }}>Техподдержка</Link></li>}
        </ul>
      </div>

      {/* ПРАВАЯ ЧАСТЬ */}
      <div
        className="profile-main"
        style={{
          flex: 1,
          backgroundColor: "white",
          borderRadius: "10px",
          padding: "30px",
          boxShadow: "0 2px 10px rgba(0,0,0,0.05)",
        }}
      >
        <h2
          style={{
            marginTop: 0,
            borderBottom: "1px solid #eee",
            paddingBottom: "15px",
          }}
        >
          Публичный профиль
        </h2>

        <div style={{ marginTop: "25px" }}>
          <h4 style={{ marginBottom: "15px" }}>Основные сведения</h4>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "15px",
              maxWidth: "650px",
            }}
          >
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "16px",
                  marginBottom: "5px",
                  color: "#555",
                }}
              >
                Никнейм
              </label>
              <input
                type="text"
                name="nickname"
                value={userData.nickname || ""}
                onChange={handleChange}
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "6px",
                  border: "1px solid #ccc",
                  boxSizing: "border-box",
                }}
              />
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "16px",
                  marginBottom: "5px",
                  color: "#555",
                }}
              >
                Email (нельзя изменить)
              </label>
              <input
                type="email"
                value={userData.email || ""}
                disabled
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "6px",
                  border: "1px solid #eee",
                  backgroundColor: "#f9f9f9",
                  boxSizing: "border-box",
                  color: "#888",
                }}
              />
            </div>

            <AvatarEditor value={userData.avatar} onChange={avatar=>{setUserData(prev=>({...prev,avatar}));setSaved(false);}} />

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "16px",
                  marginBottom: "5px",
                  color: "#555",
                }}
              >
                О себе
              </label>
              <textarea
                name="bio"
                value={userData.bio || ""}
                onChange={handleChange}
                rows="4"
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "6px",
                  border: "1px solid #ccc",
                  boxSizing: "border-box",
                  resize: "vertical",
                }}
              />
            </div>

            <button
              onClick={handleSave}
              style={{
                marginTop: "20px",
                padding: "12px 20px",
                backgroundColor: "#6a1b9a",
                color: "white",
                border: "none",
                borderRadius: "6px",
                fontSize: "16px",
                cursor: "pointer",
                fontWeight: "bold",
              }}
            >
              {saved ? "Сохранено!" : "Сохранить изменения"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
