import * as React from "react";

// Спільна рамка для службових листів (у стилі листа про замовлення)
export const EmailLayout: React.FC<React.PropsWithChildren<{ title: string }>> = ({
  title,
  children,
}) => (
  <div
    style={{
      fontFamily: "'Helvetica Neue', Arial, sans-serif",
      maxWidth: "600px",
      margin: "20px auto",
      border: "1px solid #eaeaea",
      borderRadius: "10px",
      overflow: "hidden",
      backgroundColor: "#ffffff",
    }}
  >
    <div
      style={{
        textAlign: "center",
        padding: "20px",
        borderBottom: "1px solid #eaeaea",
        backgroundColor: "#fafafa",
      }}
    >
      <h1
        style={{
          margin: "0",
          fontSize: "24px",
          fontWeight: "bold",
          letterSpacing: "1px",
          color: "#333",
          textTransform: "uppercase",
        }}
      >
        NEXT FURNITURE
      </h1>
    </div>

    <div style={{ padding: "30px 40px" }}>
      <h2
        style={{
          margin: "0 0 20px",
          fontSize: "22px",
          fontWeight: "600",
          color: "#333",
          textAlign: "center",
        }}
      >
        {title}
      </h2>

      {children}

      <hr
        style={{
          margin: "30px 0 25px",
          border: "none",
          borderTop: "1px solid #eaeaea",
        }}
      />
      <div
        style={{
          textAlign: "center",
          color: "#888",
          fontSize: "14px",
          lineHeight: "1.5",
        }}
      >
        <p style={{ margin: "0" }}>Z poważaniem,</p>
        <p style={{ margin: "5px 0 0", fontWeight: "bold", color: "#555" }}>
          Zespół Next Furniture
        </p>
      </div>
    </div>
  </div>
);

export const emailText: React.CSSProperties = {
  margin: "0 0 20px",
  fontSize: "16px",
  lineHeight: "1.6",
  color: "#555",
  textAlign: "center",
};

export const emailNote: React.CSSProperties = {
  margin: "0",
  fontSize: "14px",
  lineHeight: "1.6",
  color: "#888",
  textAlign: "center",
};
