/* eslint-disable @next/next/no-img-element -- у листах потрібен звичайний <img>: next/image поштовик не відкриє */
import * as React from "react";

/**
 * Спільна рамка всіх листів.
 *
 * Верстка таблицями та inline-стилями — так лист однаково виглядає в Gmail,
 * Outlook і поштових застосунках на телефоні (вони ігнорують flex/grid і <style>).
 */

export const EMAIL_COLORS = {
  page: "#F4F1EE",
  card: "#ffffff",
  text: "#111827",
  muted: "#6b7280",
  faint: "#9ca3af",
  border: "#eeeae6",
  soft: "#faf8f6",
  primary: "#7c3aed",
};

export const EMAIL_FONT =
  "'Nunito', 'Segoe UI', 'Helvetica Neue', Helvetica, Arial, sans-serif";

export const getSiteUrl = () =>
  (process.env.NEXTAUTH_URL ?? "").replace(/\/+$/, "");

/**
 * Поштові клієнти завантажують картинки самі, тож вони мають лежати на
 * публічній https-адресі. З localhost картинок у листі не показуємо.
 */
export const canEmbedImages = () => getSiteUrl().startsWith("https://");

export const absoluteUrl = (path: string) =>
  /^https?:\/\//.test(path)
    ? path
    : `${getSiteUrl()}${path.startsWith("/") ? "" : "/"}${path}`;

type Props = React.PropsWithChildren<{
  /** Заголовок над вмістом; листи замовлень малюють власний. */
  title?: string;
  /** Текст-прев'ю, який поштовик показує поруч із темою. */
  preheader?: string;
}>;

export const EmailLayout: React.FC<Props> = ({
  title,
  preheader,
  children,
}) => {
  const siteUrl = getSiteUrl();

  return (
    <div
      style={{
        margin: 0,
        padding: 0,
        backgroundColor: EMAIL_COLORS.page,
        fontFamily: EMAIL_FONT,
        color: EMAIL_COLORS.text,
      }}
    >
      {preheader && (
        <div
          style={{
            display: "none",
            maxHeight: 0,
            overflow: "hidden",
            opacity: 0,
            fontSize: "1px",
            lineHeight: "1px",
            color: EMAIL_COLORS.page,
          }}
        >
          {preheader}
        </div>
      )}

      <table
        role="presentation"
        width="100%"
        cellPadding={0}
        cellSpacing={0}
        style={{ backgroundColor: EMAIL_COLORS.page }}
      >
        <tbody>
          <tr>
            <td align="center" style={{ padding: "32px 12px" }}>
              <table
                role="presentation"
                width="100%"
                cellPadding={0}
                cellSpacing={0}
                style={{ maxWidth: "600px" }}
              >
                <tbody>
                  {/* Логотип */}
                  <tr>
                    <td align="center" style={{ paddingBottom: "24px" }}>
                      <a
                        href={siteUrl || undefined}
                        style={{
                          textDecoration: "none",
                          color: EMAIL_COLORS.text,
                        }}
                      >
                        {canEmbedImages() && (
                          <img
                            src={absoluteUrl("/images/logo1.png")}
                            alt=""
                            width={48}
                            height={48}
                            style={{
                              display: "inline-block",
                              verticalAlign: "middle",
                              marginRight: "6px",
                              border: 0,
                            }}
                          />
                        )}
                        <span
                          style={{
                            verticalAlign: "middle",
                            fontSize: "18px",
                            fontWeight: 800,
                            letterSpacing: "3px",
                          }}
                        >
                          NEXT FURNITURE
                        </span>
                      </a>
                    </td>
                  </tr>

                  {/* Картка з вмістом */}
                  <tr>
                    <td
                      style={{
                        backgroundColor: EMAIL_COLORS.card,
                        borderRadius: "20px",
                        padding: "36px 28px",
                        boxShadow: "0 10px 40px -10px rgba(0,0,0,0.08)",
                      }}
                    >
                      {title && (
                        <h1
                          style={{
                            margin: "0 0 16px",
                            fontSize: "24px",
                            lineHeight: "1.3",
                            fontWeight: 800,
                            textAlign: "center",
                            color: EMAIL_COLORS.text,
                          }}
                        >
                          {title}
                        </h1>
                      )}
                      {children}
                    </td>
                  </tr>

                  {/* Підвал */}
                  <tr>
                    <td
                      align="center"
                      style={{
                        padding: "24px 16px 0",
                        fontSize: "13px",
                        lineHeight: "1.6",
                        color: EMAIL_COLORS.faint,
                      }}
                    >
                      <p
                        style={{
                          margin: 0,
                          fontWeight: 700,
                          color: EMAIL_COLORS.muted,
                        }}
                      >
                        Zespół Next Furniture
                      </p>
                      <p style={{ margin: "4px 0 0" }}>
                        Meble, które tworzą komfort i styl w Twoim domu.
                      </p>
                      {siteUrl && (
                        <p style={{ margin: "8px 0 0" }}>
                          <a
                            href={siteUrl}
                            style={{
                              color: EMAIL_COLORS.primary,
                              textDecoration: "none",
                            }}
                          >
                            {siteUrl.replace(/^https?:\/\//, "")}
                          </a>
                        </p>
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
};

export const emailText: React.CSSProperties = {
  margin: "0 0 20px",
  fontSize: "16px",
  lineHeight: "1.6",
  color: EMAIL_COLORS.muted,
  textAlign: "center",
};

export const emailNote: React.CSSProperties = {
  margin: "0",
  fontSize: "14px",
  lineHeight: "1.6",
  color: EMAIL_COLORS.faint,
  textAlign: "center",
};

/** Кнопка-посилання, що працює й в Outlook (без flex та padding на <a> всередині таблиці). */
export const EmailButton: React.FC<
  React.PropsWithChildren<{ href: string; color?: string }>
> = ({ href, color = EMAIL_COLORS.primary, children }) => (
  <table role="presentation" cellPadding={0} cellSpacing={0} align="center">
    <tbody>
      <tr>
        <td
          align="center"
          style={{ borderRadius: "12px", backgroundColor: color }}
        >
          <a
            href={href}
            style={{
              display: "inline-block",
              padding: "15px 32px",
              fontSize: "16px",
              fontWeight: 800,
              color: "#ffffff",
              textDecoration: "none",
              borderRadius: "12px",
            }}
          >
            {children}
          </a>
        </td>
      </tr>
    </tbody>
  </table>
);
