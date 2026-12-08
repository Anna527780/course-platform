import React, { useState, useEffect, useRef } from "react";
import io from "socket.io-client";

const socket = io("http://localhost:3000");

const Chat = ({ courseId, courseTitle, userEmail, onClose }) => {
  const [message, setMessage] = useState("");
  const [chat, setChat] = useState([]);
  const [isConnected, setIsConnected] = useState(socket.connected);
  const chatEndRef = useRef(null);

  useEffect(() => {
    if (socket.connected) {
      setIsConnected(true);
    }

    const onConnect = () => setIsConnected(true);
    const onDisconnect = () => setIsConnected(false);

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);



    socket.emit("join_course", courseId);

    const onMessage = (msg) => {
      setChat((prev) => [...prev, msg]);
    };
    
    socket.on("chat message", onMessage);

    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });

    return () => {
      socket.emit("leave_course", courseId);
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("chat message", onMessage);
    };
  }, [courseId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat]);

  const sendMessage = (e) => {
    e.preventDefault();
    if (message.trim()) {
      socket.emit("chat message", {
        courseId: courseId,
        text: message,
        user: userEmail,
      });
      setMessage("");
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h3
          style={{
            margin: 0,
            display: "flex",
            alignItems: "center",
            fontSize: "16px",
            color: "#333",
          }}
        >
          {courseTitle}
          <span
            title={isConnected ? "Подключено" : "Нет соединения"}
            style={{
              display: "inline-block",
              width: "8px",
              height: "8px",
              borderRadius: "50%",
              backgroundColor: isConnected ? "#4caf50" : "#f44336",
              marginLeft: "10px",
            }}
          ></span>
        </h3>
        <button onClick={onClose} style={styles.closeBtn}>
          ✖
        </button>
      </div>

      <div style={styles.chatArea}>
        {chat.map((msg, index) => (
          <div key={index} style={styles.messageBlock}>
            <div style={styles.userName}>{msg.user}</div>
            <div style={styles.messageText}>{msg.text}</div>
            <div style={styles.time}>{msg.time}</div>
          </div>
        ))}
        <div ref={chatEndRef} />
      </div>

      <form onSubmit={sendMessage} style={styles.form}>
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Написать сообщение..."
          style={styles.input}
        />
        <button type="submit" style={styles.sendBtn}>
          Отправить
        </button>
      </form>
    </div>
  );
};

const styles = {
  container: {
    position: "fixed",
    top: "70px",
    right: 0,
    bottom: 0,
    width: "350px",
    backgroundColor: "white",
    boxShadow: "-4px 0 15px rgba(0,0,0,0.1)",
    display: "flex",
    flexDirection: "column",
    zIndex: 1000,
    transition: "transform 0.3s ease-in-out",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "15px 20px",
    borderBottom: "1px solid #eee",
    backgroundColor: "#f8f6fc",
  },
  closeBtn: {
    background: "none",
    border: "none",
    fontSize: "18px",
    cursor: "pointer",
    color: "#666",
  },
  chatArea: {
    flex: 1,
    overflowY: "auto",
    padding: "15px",
    backgroundColor: "#fff",
  },
  messageBlock: {
    marginBottom: "15px",
    display: "flex",
    flexDirection: "column",
  },
  userName: {
    fontSize: "12px",
    fontWeight: "bold",
    color: "#666",
    marginBottom: "3px",
  },
  messageText: {
    backgroundColor: "#f0f2f5",
    padding: "10px 14px",
    borderRadius: "12px",
    borderBottomLeftRadius: "2px",
    alignSelf: "flex-start",
    maxWidth: "85%",
    wordWrap: "break-word",
    fontSize: "14px",
    color: "#333",
  },
  time: {
    fontSize: "10px",
    color: "#999",
    marginTop: "4px",
    marginLeft: "4px",
  },
  form: {
    display: "flex",
    padding: "15px",
    borderTop: "1px solid #eee",
    backgroundColor: "#f8f6fc",
  },
  input: {
    flex: 1,
    padding: "10px 15px",
    borderRadius: "20px",
    border: "1px solid #ddd",
    outline: "none",
    marginRight: "10px",
    fontSize: "14px",
  },
  sendBtn: {
    backgroundColor: "#1a73e8",
    color: "white",
    border: "none",
    borderRadius: "20px",
    padding: "0 20px",
    cursor: "pointer",
    fontWeight: "bold",
    transition: "background-color 0.2s",
  },
};

export default Chat;
