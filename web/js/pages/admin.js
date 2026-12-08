/**
 * 408 补给站 · 讨论区审核台（隐藏路由 #/admin）
 * 需要 DSH408_ADMIN_TOKEN，页面只负责展示与操作，不把令牌写入存储。
 */
import { h, mount, icon, toast } from "../ui.js?v=20261208e";

export async function render(view, ctx) {
  const token = h("input", {
    class: "input", type: "password", placeholder: "管理员令牌", autocomplete: "off",
  });
  const list = h("div", { class: "admin-list" });

  async function load() {
    list.innerHTML = "";
    list.appendChild(h("p", { class: "community-empty", text: "正在读取审核队列…" }));
    try {
      const data = await ctx.api.adminQueue(token.value.trim());
      list.innerHTML = "";
      const items = data.comments || [];
      if (!items.length) {
        list.appendChild(h("p", { class: "community-empty", text: "当前没有待审核评论。" }));
        return;
      }
      items.forEach((item) => {
        const row = h("article", { class: "community-item" },
          h("div", { class: "community-item__head" },
            h("b", { text: item.nickname }),
            h("span", { class: "community-status", text: item.status })
          ),
          h("p", { class: "community-item__body", text: item.body || "" }),
          item.imageUrl ? h("img", { class: "community-item__image", src: item.imageUrl, alt: "待审核图片" }) : null,
          h("div", { class: "community-item__foot" },
            h("button", {
              class: "btn btn--sm btn--ghost", type: "button",
              onClick: () => moderate(item.id, "published"),
            }, "放行"),
            h("button", {
              class: "btn btn--sm btn--ghost", type: "button",
              onClick: () => moderate(item.id, "shadow"),
            }, "折叠"),
            h("button", {
              class: "btn btn--sm btn--ghost", type: "button",
              onClick: () => moderate(item.id, "removed"),
            }, "删除")
          )
        );
        list.appendChild(row);
      });
    } catch (error) {
      list.innerHTML = "";
      list.appendChild(h("p", { class: "community-empty", text: error.message }));
    }
  }

  async function moderate(id, status) {
    try {
      await ctx.api.adminModerate(token.value.trim(), id, status);
      toast("已更新审核状态", "success");
      await load();
    } catch (error) {
      toast(error.message, "error");
    }
  }

  mount(view, h("div", { class: "page admin-page" },
    h("div", { class: "page-head" },
      h("div", null,
        h("div", { class: "eyebrow", text: "MODERATION · 408" }),
        h("h1", { class: "page-head__title" }, "讨论区审核台"),
        h("p", { class: "page-head__sub", text: "输入环境变量 DSH408_ADMIN_TOKEN 对应的令牌，处理被折叠或待复核的评论。令牌只保存在本页内存中。" })
      )
    ),
    h("section", { class: "community-card" },
      h("div", { class: "community-head" },
        h("div", null, h("h3", { text: "待处理" })),
        h("div", { class: "admin-token-row" }, token,
          h("button", { class: "btn btn--primary btn--sm", type: "button", onClick: load }, icon("refresh"), h("span", { text: "读取" })))
      ),
      list
    )
  ));
  return { title: "审核台" };
}
