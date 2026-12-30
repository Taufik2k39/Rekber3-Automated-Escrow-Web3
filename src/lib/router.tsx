import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type AnchorHTMLAttributes,
  type ReactNode,
} from "react";

interface RouterContextValue {
  pathname: string;
  push: (path: string) => void;
  replace: (path: string) => void;
}

const RouterContext = createContext<RouterContextValue>({
  pathname: "/",
  push: () => {},
  replace: () => {},
});

function readPathname(): string {
  if (typeof window === "undefined") return "/";
  const p = window.location.pathname || "/";
  return p === "" ? "/" : p;
}

export function RouterProvider({ children }: { children: ReactNode }) {
  const [pathname, setPathname] = useState<string>(readPathname);

  useEffect(() => {
    const onPopState = () => setPathname(readPathname());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const push = useCallback((path: string) => {
    const target = path.startsWith("/") ? path : `/${path}`;
    if (window.location.pathname !== target) {
      window.history.pushState({}, "", target);
    }
    setPathname(target);
  }, []);

  const replace = useCallback((path: string) => {
    const target = path.startsWith("/") ? path : `/${path}`;
    window.history.replaceState({}, "", target);
    setPathname(target);
  }, []);

  const value = useMemo(() => ({ pathname, push, replace }), [pathname, push, replace]);

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function usePathname(): string {
  return useContext(RouterContext).pathname;
}

export function useRouter() {
  const { push, replace } = useContext(RouterContext);
  return useMemo(() => ({ push, replace }), [push, replace]);
}

interface LinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  children: ReactNode;
}

export function Link({ href, onClick, children, ...props }: LinkProps) {
  const { push } = useRouter();
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      props.target === "_blank"
    ) {
      return;
    }
    e.preventDefault();
    push(href);
  };
  return (
    <a href={href} onClick={handleClick} {...props}>
      {children}
    </a>
  );
}
