'use client';

// The Posters' pictures for Real3DLayer (poster-pictures.ts): one set of textured quads per scene and reader, fed the
// posters' places each time the pieces are built, moved with a drag, and put back when a drag ends without a change.
// Reads pictures as the Image element does (the reader's own identity, the share code a visitor carries).

import { useEffect, useMemo, useRef } from 'react';
import type * as THREE from 'three';
import {
  isAppBoardShape,
  isWhiteboardShape,
  posterPicture,
  type Element,
  type WhiteboardMark,
} from '@livehuddle/document';
import { apiFetchImageBlobUrl, releaseImageBlobUrl } from '@/lib/api-client';
import {
  createPosterPictures,
  type PosterPictureEntry,
  type PosterPictures,
} from './poster-pictures';
import { createBoardFaces, type BoardFaceEntry, type BoardFaces } from './board-faces';

const NO_MARKS: readonly WhiteboardMark[] = [];

/** A Whiteboard's face rides the posters' places (its model marks it the same way) and draws its marks instead. */
export type PictureEntry = PosterPictureEntry & {
  marks?: readonly WhiteboardMark[];
  hint?: boolean;
};

/** Whose pictures to read: the reader, the document and a visitor's share code (BoxedElementView's imageContext). */
export type PosterPictureSource = { ownerId: string; documentId: string; shareCode: string | null };

/** Each poster's picture place (PiecesMesh.posterPictures) with the picture it frames now. */
export function posterEntries(
  places: ReadonlyMap<string, readonly number[]>,
  byId: ReadonlyMap<string, Element>,
): Map<string, PictureEntry> {
  const out = new Map<string, PictureEntry>();
  for (const [id, corners] of places) {
    const el = byId.get(id);
    // A Whiteboard (whiteboard.md "In 3D"): its marks, the same array while none change, so its texture is kept. A
    // Plan Board's face is the same unlit white face with no marks (team-pieces.md "Plan Board").
    if (el?.type === 'shape' && isWhiteboardShape(el.shape))
      out.set(id, { corners, imageId: null, marks: el.whiteboardMarks ?? NO_MARKS, hint: true });
    else if (el?.type === 'shape' && isAppBoardShape(el.shape))
      out.set(id, { corners, imageId: null, marks: NO_MARKS });
    else out.set(id, { corners, imageId: posterPicture(el) });
  }
  return out;
}

export function usePosterPictures(
  scene: () => THREE.Scene | null,
  source: PosterPictureSource | undefined,
) {
  const pictures = useRef<PosterPictures | null>(null);
  const last = useRef<ReadonlyMap<string, PosterPictureEntry>>(new Map());
  const boards = useRef<{ faces: BoardFaces; scene: THREE.Scene } | null>(null);
  const lastBoards = useRef<ReadonlyMap<string, BoardFaceEntry>>(new Map());
  const hiddenRef = useRef<ReadonlySet<string>>(new Set());
  const sourceRef = useRef(source);
  const sceneRef = useRef(scene);
  useEffect(() => {
    sourceRef.current = source;
    sceneRef.current = scene;
  });
  const key = source ? [source.ownerId, source.documentId, source.shareCode ?? ''].join('\0') : '';
  useEffect(() => {
    const s = sceneRef.current();
    const src = sourceRef.current;
    if (!s || !src || !key) return;
    const made = createPosterPictures({
      // Offline Mode keeps a picture's bytes in its id (a data: URI): nothing to fetch, nothing to give back.
      load: async (imageId, maxEdge) =>
        imageId.startsWith('data:')
          ? imageId
          : apiFetchImageBlobUrl(src.ownerId, imageId, {
              documentId: src.documentId,
              shareCode: src.shareCode,
              maxEdge,
            }),
      release: (url) => {
        if (!url.startsWith('data:')) releaseImageBlobUrl(url);
      },
    });
    s.add(made.object);
    pictures.current = made;
    made.set(last.current);
    made.hide(hiddenRef.current);
    return () => {
      s.remove(made.object);
      made.dispose();
      if (pictures.current === made) pictures.current = null;
    };
  }, [key]);
  // The Whiteboards' faces need no reader: made with the first board, kept on the scene they were made on.
  const boardFaces = () => {
    const s = sceneRef.current();
    if (!s) return null;
    if (boards.current?.scene !== s) {
      if (boards.current) {
        boards.current.scene.remove(boards.current.faces.object);
        boards.current.faces.dispose();
      }
      const faces = createBoardFaces();
      s.add(faces.object);
      faces.hide(hiddenRef.current);
      boards.current = { faces, scene: s };
    }
    return boards.current.faces;
  };
  const boardFacesRef = useRef(boardFaces);
  useEffect(() => {
    boardFacesRef.current = boardFaces;
  });
  useEffect(
    () => () => {
      if (!boards.current) return;
      boards.current.scene.remove(boards.current.faces.object);
      boards.current.faces.dispose();
      boards.current = null;
    },
    [],
  );
  return useMemo(
    () => ({
      /** Every poster and Whiteboard now (the pieces were built). */
      set(entries: ReadonlyMap<string, PictureEntry>) {
        const posters = new Map<string, PosterPictureEntry>();
        const faces = new Map<string, BoardFaceEntry>();
        for (const [id, e] of entries)
          if (e.marks) faces.set(id, { corners: e.corners, marks: e.marks, hint: e.hint });
          else posters.set(id, e);
        last.current = posters;
        pictures.current?.set(posters);
        lastBoards.current = faces;
        if (faces.size > 0 || boards.current) boardFacesRef.current()?.set(faces);
      },
      /** Hides these posters' pictures, their wall cut down (wall-held-pieces.ts); the rest show. */
      hide(ids: ReadonlySet<string>) {
        hiddenRef.current = ids;
        pictures.current?.hide(ids);
        boards.current?.faces.hide(ids);
      },
      /** The posters a drag carries, where it carries them. */
      move(places: ReadonlyMap<string, readonly number[]>) {
        pictures.current?.move(places);
        boards.current?.faces.move(places);
      },
      /** The posters a drag carried, back where the board last built them. */
      restore(ids: Iterable<string>) {
        const back = new Map<string, readonly number[]>();
        for (const id of ids) {
          const entry = last.current.get(id);
          const face = lastBoards.current.get(id);
          if (entry) back.set(id, entry.corners);
          else if (face) back.set(id, face.corners);
        }
        pictures.current?.move(back);
        boards.current?.faces.move(back);
      },
    }),
    [],
  );
}
