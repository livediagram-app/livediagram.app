'use client';

// One item's share links, whether it has a password and who may open them (its sign-in rule), for the Share dialog:
// one request when it opens, each change applied at once and taken back on a refusal.

import { useCallback, useEffect, useInsertionEffect, useRef, useState } from 'react';
import {
  SHARE_SIGN_IN_OFF,
  type CreateShareLinkInput,
  type IndexClient,
  type ShareLink,
  type ShareSignInRule,
  type UpdateShareLinkInput,
} from '@liveworkspace/index-client';
import { failureText } from './errors';
import { useChanged } from '../ui/useChanged';

type ShareLinksState = {
  links: ShareLink[];
  passwordSet: boolean;
  // Who may open the item's links (one-explorer-contracts.md "Sharing and access"); off until read.
  signIn: ShareSignInRule;
  // A team item's domain box starts with this (the sharer's own domain), or null.
  suggestedDomain: string | null;
  // A team item's team name, as the index read it from the asker's token; null until read or for none.
  teamName: string | null;
  loading: boolean;
  error: boolean;
  busy: boolean;
  create: (input: CreateShareLinkInput) => Promise<ShareLink | null>;
  update: (code: string, input: UpdateShareLinkInput) => Promise<boolean>;
  revoke: (code: string) => Promise<boolean>;
  extend: (code: string) => Promise<boolean>;
  setPassword: (password: string | null) => Promise<boolean>;
  // Resolves true once the index took it; false when it refused (said through `onError`).
  setSignIn: (rule: ShareSignInRule) => Promise<boolean>;
};

export function useShareLinks(
  client: IndexClient,
  itemId: string,
  onError: (text: string) => void,
  // The item's name in quotes (“Roadmap”), so a refusal names what it was about.
  named?: string,
): ShareLinksState {
  const forItem = named ? ` for ${named}` : '';
  const [links, setLinks] = useState<ShareLink[]>([]);
  const [passwordSet, setPasswordSet] = useState(false);
  const [signIn, setSignInState] = useState<ShareSignInRule>(SHARE_SIGN_IN_OFF);
  const [suggestedDomain, setSuggestedDomain] = useState<string | null>(null);
  const [teamName, setTeamName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const latest = useRef(links);
  useInsertionEffect(() => {
    latest.current = links;
  });

  if (useChanged(client, itemId)) setLoading(true);
  useEffect(() => {
    let live = true;
    client
      .listShareLinks(itemId)
      .then((res) => {
        if (!live) return;
        setLinks(res.links);
        setPasswordSet(res.passwordSet);
        setSignInState(res.signIn ?? SHARE_SIGN_IN_OFF);
        setSuggestedDomain(res.suggestedDomain ?? null);
        setTeamName(res.teamName ?? null);
        setError(false);
      })
      .catch(() => live && setError(true))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [client, itemId]);

  const create = useCallback<ShareLinksState['create']>(
    async (input) => {
      setBusy(true);
      try {
        const { link } = await client.createShareLink(itemId, input);
        setLinks((all) => [link, ...all]);
        return link;
      } catch (e) {
        onError(failureText(e, `Couldn’t make a link${forItem}. Try again.`));
        return null;
      } finally {
        setBusy(false);
      }
    },
    [client, itemId, onError, forItem],
  );

  const replace = (link: ShareLink) =>
    setLinks((all) => all.map((l) => (l.code === link.code ? link : l)));

  // The newest change to each link's field, by `code:field`. A change that settles after a newer one to the same
  // field leaves that field alone: a refusal takes back only the fields it was still the newest change to, and
  // an answer keeps any field changed since it was sent. Entries go once their change settles.
  const newest = useRef(new Map<string, number>());
  const seq = useRef(0);

  const update = useCallback<ShareLinksState['update']>(
    async (code, input) => {
      const old = latest.current.find((l) => l.code === code);
      if (!old) return false;
      const mine = ++seq.current;
      const keys = Object.keys(input) as (keyof UpdateShareLinkInput)[];
      for (const k of keys) newest.current.set(`${code}:${k}`, mine);
      // Read when the answer comes (not inside the state updater, which may run after a newer change settles).
      const changedSince = () => {
        const later = new Set<string>();
        for (const [key, at] of newest.current) {
          if (at > mine && key.startsWith(`${code}:`)) later.add(key.slice(code.length + 1));
        }
        for (const k of keys) {
          if (newest.current.get(`${code}:${k}`) === mine) newest.current.delete(`${code}:${k}`);
        }
        return later;
      };
      setLinks((all) => all.map((l) => (l.code === code ? { ...l, ...input } : l)));
      try {
        const { link } = await client.updateShareLink(code, input);
        const later = changedSince();
        setLinks((all) =>
          all.map((l) => {
            if (l.code !== code) return l;
            const next = { ...link } as Record<string, unknown>;
            for (const k of later) next[k] = (l as Record<string, unknown>)[k];
            return next as ShareLink;
          }),
        );
        return true;
      } catch (e) {
        const later = changedSince();
        setLinks((all) =>
          all.map((l) => {
            if (l.code !== code) return l;
            const next = { ...l } as Record<string, unknown>;
            for (const k of keys) if (!later.has(k)) next[k] = old[k];
            return next as ShareLink;
          }),
        );
        onError(failureText(e, `Couldn’t change that link${forItem}. Try again.`));
        return false;
      }
    },
    [client, onError, forItem],
  );

  const revoke = useCallback<ShareLinksState['revoke']>(
    async (code) => {
      const at = latest.current.findIndex((l) => l.code === code);
      const old = latest.current[at];
      setLinks((all) => all.filter((l) => l.code !== code));
      try {
        await client.revokeShareLink(code);
        return true;
      } catch (e) {
        // Back where it was in the list, not at the top (the top is where a new link goes).
        if (old) {
          setLinks((all) =>
            all.some((l) => l.code === code) ? all : [...all.slice(0, at), old, ...all.slice(at)],
          );
        }
        onError(failureText(e, `Couldn’t turn that link off${forItem}. Try again.`));
        return false;
      }
    },
    [client, onError, forItem],
  );

  const extend = useCallback<ShareLinksState['extend']>(
    async (code) => {
      try {
        const { link } = await client.extendShareLink(code);
        replace(link);
        return true;
      } catch (e) {
        onError(failureText(e, `Couldn’t extend that link${forItem}. Try again.`));
        return false;
      }
    },
    [client, onError, forItem],
  );

  const setPassword = useCallback<ShareLinksState['setPassword']>(
    async (password) => {
      setBusy(true);
      try {
        const res = await client.setSharePassword(itemId, password);
        setPasswordSet(res.passwordSet);
        return true;
      } catch (e) {
        onError(failureText(e, `Couldn’t change the password${forItem}. Try again.`));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [client, itemId, onError, forItem],
  );

  const setSignIn = useCallback<ShareLinksState['setSignIn']>(
    async (rule) => {
      setBusy(true);
      try {
        const res = await client.setShareSignIn(itemId, rule);
        setSignInState(res.signIn);
        return true;
      } catch (e) {
        onError(failureText(e, `Couldn’t change who can open the passes${forItem}. Try again.`));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [client, itemId, onError, forItem],
  );

  return {
    links,
    passwordSet,
    signIn,
    suggestedDomain,
    teamName,
    loading,
    error,
    busy,
    create,
    update,
    revoke,
    extend,
    setPassword,
    setSignIn,
  };
}
