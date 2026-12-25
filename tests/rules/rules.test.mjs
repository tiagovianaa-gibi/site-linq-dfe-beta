// Roda só no emulador (projeto demo-*): npm run test:rules na raiz. Precisa de Java 21.
import { after, before, beforeEach, test } from "node:test";
import { readFileSync } from "node:fs";
import { assertFails, assertSucceeds, initializeTestEnvironment } from "@firebase/rules-unit-testing";
import {
  collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where, writeBatch,
} from "firebase/firestore";
import { getBytes, ref, uploadBytes } from "firebase/storage";

const rules = (name) => readFileSync(new URL(`../../${name}`, import.meta.url), "utf8");
let env;
const as = (email, extra = {}) =>
  env.authenticatedContext(email.split("@")[0], { email, email_verified: true, ...extra });
const liga = () => as("liga@x.com").firestore();
const quad = () => as("a@x.com").firestore();
const news = () => as("news@x.com").firestore();
const player = () => as("player@x.com").firestore();
const anon = () => env.unauthenticatedContext().firestore();

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-linq",
    firestore: { rules: rules("firestore.rules") },
    storage: { rules: rules("storage.rules") },
  });
});
after(() => env?.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const put = (path, data) => setDoc(doc(db, path), data);
    await put("users/liga@x.com", { papel: "LIGA_ADMIN" });
    await put("users/news@x.com", { papel: "COMUNICACAO_ADMIN" });
    await put("users/a@x.com", { papel: "QUADRILHA_ADMIN", quadrilhaId: "a", mustChangePassword: true });
    await put("users/vazio@x.com", { papel: "QUADRILHA_ADMIN", quadrilhaId: null });
    for (const id of ["a", "b"]) {
      await put(`quadrilhas/${id}`, { nome: id });
      await put(`financeiro_quadrilha/${id}1`, { quadrilhaId: id, valor: 1 });
      await put(`documentos_quadrilha/${id}1`, { quadrilhaId: id });
      await put(`etapas/e1/quadrilhas/${id}/participantes/p1`, { nome: "x" });
    }
    await put("assembleias/1", { titulo: "x" });
    await put("noticias/pub", { status: "publicada" });
    await put("noticias/rasc", { status: "rascunho" });
    await put("palpite_config/market", { open: true });
    await put("palpite_users/player", { arriunas: 1 });
  });
});

test("Liga lê e altera tudo no portal", async () => {
  const db = liga();
  for (const name of ["quadrilhas", "financeiro_quadrilha", "documentos_quadrilha", "assembleias", "noticias", "users"]) {
    await assertSucceeds(getDocs(collection(db, name)));
  }
  await assertSucceeds(setDoc(doc(db, "quadrilhas/a"), { nome: "novo" }, { merge: true }));
  await assertSucceeds(setDoc(doc(db, "users/novo@x.com"), { papel: "QUADRILHA_ADMIN", quadrilhaId: "b" }));
});

test("quadrilha lê só o que é dela", async () => {
  const db = quad();
  await assertSucceeds(getDoc(doc(db, "quadrilhas/a")));
  await assertFails(getDoc(doc(db, "quadrilhas/b")));
  await assertFails(getDocs(collection(db, "quadrilhas")));
  for (const name of ["financeiro_quadrilha", "documentos_quadrilha"]) {
    await assertSucceeds(getDocs(query(collection(db, name), where("quadrilhaId", "==", "a"))));
    await assertFails(getDocs(query(collection(db, name), where("quadrilhaId", "==", "b"))));
    await assertFails(getDocs(collection(db, name)));
  }
  await assertSucceeds(getDocs(collection(db, "etapas/e1/quadrilhas/a/participantes")));
  await assertFails(getDocs(collection(db, "etapas/e1/quadrilhas/b/participantes")));
  await assertFails(getDocs(collection(db, "assembleias")));
});

test("quadrilha não altera nada", async () => {
  const db = quad();
  await assertFails(updateDoc(doc(db, "quadrilhas/a"), { nome: "x" }));
  await assertFails(updateDoc(doc(db, "financeiro_quadrilha/a1"), { valor: 0 }));
  await assertFails(deleteDoc(doc(db, "documentos_quadrilha/a1")));
  await assertFails(setDoc(doc(db, "etapas/e1/quadrilhas/a/participantes/p2"), { nome: "y" }));
});

test("ninguém vira administrador sozinho", async () => {
  await assertFails(updateDoc(doc(quad(), "users/a@x.com"), { papel: "LIGA_ADMIN" }));
  await assertFails(updateDoc(doc(quad(), "users/a@x.com"), { quadrilhaId: "b" }));
  await assertFails(setDoc(doc(player(), "users/player@x.com"), { papel: "LIGA_ADMIN" }));
  await assertFails(setDoc(doc(player(), "users/player"), { papel: "LIGA_ADMIN" }));
  await assertSucceeds(updateDoc(doc(quad(), "users/a@x.com"), { mustChangePassword: false }));
});

test("e-mail não verificado não herda o papel", async () => {
  const db = as("liga@x.com", { email_verified: false }).firestore();
  await assertFails(getDocs(collection(db, "financeiro_quadrilha")));
});

test("login sem cadastro ou sem quadrilha não lê dados", async () => {
  for (const db of [player(), as("vazio@x.com").firestore(), anon()]) {
    await assertFails(getDocs(collection(db, "financeiro_quadrilha")));
    await assertFails(getDoc(doc(db, "quadrilhas/a")));
    await assertFails(getDoc(doc(db, "users/liga@x.com")));
  }
});

test("público lê só notícia publicada", async () => {
  const db = anon();
  await assertSucceeds(getDocs(query(collection(db, "noticias"), where("status", "==", "publicada"))));
  await assertSucceeds(getDoc(doc(db, "noticias/pub")));
  await assertFails(getDoc(doc(db, "noticias/rasc")));
  await assertFails(getDocs(collection(db, "noticias")));
  await assertFails(setDoc(doc(quad(), "noticias/x"), { status: "publicada" }));
  await assertSucceeds(getDocs(collection(news(), "noticias")));
  await assertSucceeds(setDoc(doc(news(), "noticias/x"), { status: "rascunho" }));
});

test("jogos: só a Liga administra", async () => {
  await assertSucceeds(getDoc(doc(player(), "palpite_config/market")));
  await assertFails(setDoc(doc(player(), "palpite_config/market"), { open: false }));
  await assertSucceeds(setDoc(doc(liga(), "palpite_config/market"), { open: false }));
  const db = liga();
  const batch = writeBatch(db);
  await assertSucceeds(
    batch
      .set(doc(db, "palpite_users/player"), { arriunas: 5 }, { merge: true })
      .commit()
  );
  await assertSucceeds(setDoc(doc(player(), "cardSerials/c1"), { nextSerial: 2 }));
  await assertSucceeds(setDoc(doc(player(), "cardSerials/c1"), { nextSerial: 3 }));
  await assertFails(setDoc(doc(player(), "cardSerials/c1"), { nextSerial: 1 }));
});

test("Storage: só editor de notícias envia imagem", async () => {
  const png = new Uint8Array([137, 80, 78, 71]);
  const send = (ctx, path, contentType = "image/png") => uploadBytes(ref(ctx.storage(), path), png, { contentType });
  await assertSucceeds(send(as("news@x.com"), "news-covers/a.png"));
  await assertSucceeds(getBytes(ref(env.unauthenticatedContext().storage(), "news-covers/a.png")));
  await assertFails(send(as("a@x.com"), "news-covers/b.png"));
  await assertFails(send(as("news@x.com"), "news-covers/c.html", "text/html"));
  await assertFails(send(as("news@x.com"), "outra/a.png"));
});
