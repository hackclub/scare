import Link from "next/link";

import { PageHead } from "~/app/platform/_components/page-head";
import { Secret } from "~/app/platform/profile/secret";
import { PUMPKINS_PER_HOUR } from "~/lib/program";
import { requireAdmin } from "~/server/admin";
import { db } from "~/server/db";
import { getIdentity, type HackClubAddress } from "~/server/hackclub";
import { fulfillOrder, rejectOrder } from "../actions";
import { ActionForm } from "../_components/action-form";

export const metadata = { title: "Orders" };

const STATUSES = ["PENDING", "FULFILLED", "REJECTED", "CANCELLED"] as const;
type Status = (typeof STATUSES)[number];
const LABEL: Record<Status, string> = {
  PENDING: "Pending",
  FULFILLED: "Fulfilled",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

// Grants are paid from the Pumpkins spent, at whichever hourly rate we're paying out.
const RATES = [4, 3] as const;
type Rate = (typeof RATES)[number];
const usd = (pumpkins: number, rate: Rate) =>
  ((pumpkins * rate) / PUMPKINS_PER_HOUR).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });

const isUrl = (s: string | null) => Boolean(s && /^https?:\/\//.test(s));

const formatAddress = (a: HackClubAddress) =>
  [
    [a.first_name, a.last_name].filter(Boolean).join(" "),
    a.line_1,
    a.line_2,
    [a.city, a.state, a.postal_code].filter(Boolean).join(", "),
    a.country,
  ]
    .filter(Boolean)
    .join("\n");

export default async function Orders({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; rate?: string }>;
}) {
  await requireAdmin();
  const { status: raw, rate: rawRate } = await searchParams;
  const status: Status = (STATUSES as readonly string[]).includes(raw ?? "")
    ? (raw as Status)
    : "PENDING";
  const rate: Rate = rawRate === "3" ? 3 : 4;
  const other: Rate = rate === 4 ? 3 : 4;

  const orders = await db.order.findMany({
    where: { status },
    orderBy: { createdAt: status === "PENDING" ? "asc" : "desc" },
    take: 200,
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          slackId: true,
          pumpkins: true,
        },
      },
    },
  });

  // Addresses aren't stored in Scare; read them live from Hack Club Auth, once per person.
  const userIds = [...new Set(orders.map((o) => o.user.id))];
  const identities = await Promise.all(userIds.map((id) => getIdentity(id)));
  const addresses = new Map(
    userIds.map((id, i) => {
      const r = identities[i]!;
      const a = r.ok
        ? (r.me.identity.addresses?.find((x) => x.primary) ??
          r.me.identity.addresses?.[0])
        : undefined;
      return [
        id,
        a
          ? formatAddress(a)
          : r.ok
            ? "none on file"
            : "couldn't read (they need to sign in again)",
      ];
    }),
  );

  const total = orders.reduce((n, o) => n + o.pumpkins, 0);

  return (
    <>
      <PageHead
        title="Orders"
        lead="Send the grant, then mark the order fulfilled. Rejecting a pending order refunds its Pumpkins."
      />
      <div className="adm-orders-bar">
        <nav className="adm-tabs" aria-label="Filter orders">
          {STATUSES.map((s) => (
            <Link
              key={s}
              href={`/admin/orders?status=${s}&rate=${rate}`}
              className="adm-tab"
              aria-current={s === status ? "page" : undefined}
            >
              {LABEL[s]}
            </Link>
          ))}
        </nav>
        <nav className="adm-tabs" aria-label="Grant rate">
          {RATES.map((r) => (
            <Link
              key={r}
              href={`/admin/orders?status=${status}&rate=${r}`}
              className="adm-tab"
              aria-current={r === rate ? "page" : undefined}
            >
              ${r}/hr
            </Link>
          ))}
        </nav>
      </div>

      {orders.length === 0 ? (
        <p className="pf-empty frame">Nothing here.</p>
      ) : (
        <>
          <p className="adm-orders-total">
            {orders.length} {orders.length === 1 ? "order" : "orders"} · {total}{" "}
            Pumpkins · <strong>{usd(total, rate)}</strong> at ${rate}/hr
            <span>
              {" "}
              · {usd(total, other)} at ${other}/hr
            </span>
          </p>
          <ul className="adm-cards">
            {orders.map((o) => (
              <li key={o.id} className="frame adm-order">
                <div className="adm-order-main">
                  <div className="adm-order-grant">
                    <span className="adm-big">{usd(o.pumpkins, rate)}</span>
                    <span className="adm-order-sub">
                      {o.pumpkins} Pumpkins · {usd(o.pumpkins, other)} at $
                      {other}/hr
                    </span>
                  </div>
                  <div className="adm-order-what">
                    <h3>{o.itemName}</h3>
                    <span className="adm-order-sub">
                      {o.createdAt.toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                </div>

                <div className="adm-order-info">
                  <section>
                    <h4>For</h4>
                    <p>
                      <Link href={`/admin/users/${o.user.id}`} className="link">
                        {o.user.name ?? "Unnamed"}
                      </Link>
                    </p>
                    <p className="adm-order-sub">
                      {o.user.email ?? "no email"}
                    </p>
                    <p className="adm-order-sub pf-mono">
                      {o.user.slackId ?? "no Slack"} · {o.user.pumpkins} left
                    </p>
                  </section>
                  <section>
                    <h4>Ship to</h4>
                    <p className="adm-address">
                      <Secret
                        value={addresses.get(o.user.id)!}
                        label="address"
                      />
                    </p>
                  </section>
                  <section>
                    <h4>Details</h4>
                    <p className="adm-order-details">
                      {o.details ? (
                        isUrl(o.details) ? (
                          <a
                            href={o.details}
                            className="link"
                            target="_blank"
                            rel="noreferrer noopener"
                          >
                            {o.details}
                          </a>
                        ) : (
                          o.details
                        )
                      ) : (
                        <span className="adm-order-sub">none</span>
                      )}
                    </p>
                  </section>
                </div>

                {(o.adminNote ?? o.handledBy) && (
                  <p className="adm-order-note">
                    {o.adminNote}
                    {o.handledBy && (
                      <span className="adm-order-sub pf-mono">
                        {" "}
                        · {o.handledBy}
                      </span>
                    )}
                  </p>
                )}

                {o.status === "PENDING" && (
                  <div className="adm-decide">
                    <ActionForm action={fulfillOrder} submit="Mark fulfilled">
                      <input type="hidden" name="orderId" value={o.id} />
                      <input
                        name="note"
                        className="input"
                        maxLength={1000}
                        placeholder="Note (optional), e.g. grant link"
                        aria-label="Note"
                      />
                    </ActionForm>
                    <ActionForm
                      action={rejectOrder}
                      submit="Reject and refund"
                      tone="danger"
                    >
                      <input type="hidden" name="orderId" value={o.id} />
                      <input
                        name="note"
                        className="input"
                        maxLength={1000}
                        required
                        placeholder="Why"
                        aria-label="Why"
                      />
                    </ActionForm>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
