import { useState, useEffect, useRef } from "react";
export function useResearch(api) {
  const [companies, setCompanies] = useState([]),
    [company, setCompany] = useState(null),
    [loadingList, setLoadingList] = useState(true),
    [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [capabilities, setCapabilities] = useState(null);
  const selected = useRef(null),
    seq = useRef(0),
    locked = useRef(false);
  async function invoke(method, args = {}) {
    const result = await api[method](args);
    if (!result.ok) throw new Error(result.error?.message ?? "请求失败");
    return result.value;
  }
  async function list() {
    const rows = await invoke("list");
    setCompanies(rows);
    return rows;
  }
  async function select(id) {
    selected.current = id;
    const token = ++seq.current;
    setError("");
    setCompany(null);
    if (!id) return;
    try {
      const c = await invoke("get", { id });
      if (seq.current === token) setCompany(c);
    } catch (e) {
      if (seq.current === token) setError(e.message);
    }
  }
  useEffect(() => {
    let alive = true;
    invoke("capabilities")
      .then((v) => {
        if (alive) setCapabilities(v);
      })
      .catch((e) => {
        if (alive) setError(e.message);
      });
    list()
      .catch((e) => alive && setError(e.message))
      .finally(() => alive && setLoadingList(false));
    return () => {
      alive = false;
      seq.current++;
    };
  }, []);
  useEffect(() => {
    if (busy) return;
    let alive = true;
    const timer = setInterval(async () => {
      if (
        document.hidden ||
        document.activeElement?.matches("input,textarea,select")
      )
        return;
      try {
        const id = selected.current;
        if (id) {
          const c = await invoke("get", { id });
          if (alive && id === selected.current) setCompany(c);
        }
        await list();
      } catch (e) {
        if (alive) setError(e.message);
      }
    }, 15000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [company?.id, busy]);
  async function call(method, args = {}) {
    if (locked.current) return;
    locked.current = true;
    setBusy(method);
    setError("");
    setNotice("");
    try {
      const v = await invoke(method, args);
      if (v.company) {
        selected.current = v.company.id;
        setCompany(v.company);
      }
      await list();
      setNotice(
        v.proposal
          ? "修改已暂存，请在侧边面板审阅确认。"
          : v.run?.status === "partial"
            ? "部分来源暂不可用，已保留成功数据。"
            : "已更新",
      );
      return v;
    } catch (e) {
      setError(
        e.message.length > 500
          ? "数据不符合约定格式，未采用本次修改。请简化请求后重试。"
          : e.message,
      );
      if (selected.current)
        try {
          setCompany(await invoke("get", { id: selected.current }));
        } catch {}
      return null;
    } finally {
      locked.current = false;
      setBusy("");
    }
  }
  return {
    companies,
    loadingList,
    company,
    capabilities,
    busy,
    error,
    notice,
    select,
    call,
    invoke,
    setError,
  };
}
