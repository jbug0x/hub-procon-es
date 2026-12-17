import { type FormEvent, type ReactNode, useState } from "react";

import { EXPLANATION_MAX, OPTION_MAX, QUESTION_MAX, quizQuestionSchema } from "../schema";
import {
  checkDraft,
  type DraftErrors,
  emptyDraft,
  LETTERS,
  type QuizDraft,
  toDraft,
} from "./draft";
import { filterItems, PAGE_SIZE, pageOf } from "./list";

/**
 * O que o painel entrega ao editor de conteúdo de qualquer tipo de jogo (ADR 0006).
 * Cada ação devolve a mensagem de erro da API, ou `null` quando deu certo. O editor não
 * fala com a rede: quem chama a API é o painel.
 */
export interface ContentEditorProps {
  items: readonly { id: string; data: unknown }[];
  canEdit: boolean;
  onCreate: (data: unknown) => Promise<string | null>;
  onUpdate: (id: string, data: unknown) => Promise<string | null>;
  onArchive: (id: string) => Promise<string | null>;
}

type Editing = { id: string | null; draft: QuizDraft } | null;

/**
 * Editor das perguntas do quiz no painel: lista compacta (uma linha por pergunta), com
 * busca e páginas, porque o banco de perguntas só cresce. No tablet as perguntas são
 * sorteadas, então a ordem aqui é só a de criação. Usa as classes base do painel
 * (`card`, `field`, `input`, `button`…) e as próprias (`quiz-*`), do CSS do painel.
 */
export function QuizEditor({ items, canEdit, onCreate, onUpdate, onArchive }: ContentEditorProps) {
  const [editing, setEditing] = useState<Editing>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const found = filterItems(items, query);
  const view = pageOf(found, page);

  const act = async (fn: () => Promise<string | null>) => {
    if (busy) return false;
    setBusy(true);
    setError(null);
    const err = await fn().catch(() => "Não foi possível falar com a API.");
    setBusy(false);
    if (err) setError(err);
    return err === null;
  };

  return (
    <div className="quiz-editor">
      <div className="quiz-toolbar">
        <h2 className="section-title">Perguntas ({items.length})</h2>
        <input
          type="search"
          className="input quiz-search"
          placeholder="Buscar pergunta…"
          aria-label="Buscar perguntas"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
        />
        {canEdit && !editing && (
          <button
            type="button"
            className="button button-primary"
            onClick={() => setEditing({ id: null, draft: emptyDraft() })}
          >
            + Nova pergunta
          </button>
        )}
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {editing && editing.id === null && (
        <QuestionForm
          title="Nova pergunta"
          initial={editing.draft}
          busy={busy}
          onCancel={() => setEditing(null)}
          onSave={async (value) => {
            if (await act(() => onCreate(value))) {
              setEditing(null);
              setQuery("");
              // A nova pergunta entra no fim da lista.
              setPage(Math.ceil((items.length + 1) / PAGE_SIZE));
            }
          }}
        />
      )}

      {items.length === 0 && !editing && (
        <div className="card muted">
          Nenhuma pergunta ainda. {canEdit ? "Use “+ Nova pergunta” para começar." : ""}
        </div>
      )}
      {items.length > 0 && found.length === 0 && (
        <div className="card muted">Nenhuma pergunta encontrada para “{query.trim()}”.</div>
      )}
      {query.trim() !== "" && found.length > 0 && (
        <p className="muted small">
          {found.length === 1 ? "1 pergunta encontrada" : `${found.length} perguntas encontradas`}
        </p>
      )}

      {view.rows.length > 0 && (
        <ol className="card quiz-list">
          {view.rows.map(({ item, number }) => {
            if (editing?.id === item.id)
              return (
                <li key={item.id} className="quiz-row-open">
                  <QuestionForm
                    title={`Editar pergunta ${number}`}
                    initial={editing.draft}
                    busy={busy}
                    onCancel={() => setEditing(null)}
                    onSave={async (value) => {
                      if (await act(() => onUpdate(item.id, value))) setEditing(null);
                    }}
                  />
                </li>
              );
            const open = openId === item.id;
            return (
              <li key={item.id} className={open ? "quiz-row-open" : undefined}>
                <QuestionRow
                  number={number}
                  data={item.data}
                  open={open}
                  onToggle={() => setOpenId(open ? null : item.id)}
                />
                {open && (
                  <QuestionView
                    data={item.data}
                    actions={
                      canEdit ? (
                        <div className="quiz-actions">
                          <button
                            type="button"
                            className="button button-small"
                            disabled={busy || editing !== null}
                            onClick={() => setEditing({ id: item.id, draft: toDraft(item.data) })}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="button button-small button-danger"
                            disabled={busy}
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Arquivar a pergunta ${number}? Ela sai dos tablets na próxima sincronização.`,
                                )
                              )
                                void act(() => onArchive(item.id)).then((ok) => {
                                  if (ok) setOpenId(null);
                                });
                            }}
                          >
                            Arquivar
                          </button>
                        </div>
                      ) : null
                    }
                  />
                )}
              </li>
            );
          })}
        </ol>
      )}

      {view.pages > 1 && (
        <nav className="quiz-pager" aria-label="Páginas de perguntas">
          <button
            type="button"
            className="button button-small"
            disabled={view.page === 1}
            onClick={() => setPage(view.page - 1)}
          >
            ‹ Anterior
          </button>
          <span className="muted small">
            Página {view.page} de {view.pages}
          </span>
          <button
            type="button"
            className="button button-small"
            disabled={view.page === view.pages}
            onClick={() => setPage(view.page + 1)}
          >
            Próxima ›
          </button>
        </nav>
      )}
    </div>
  );
}

/** Linha compacta: número, enunciado em uma linha e a letra certa. Clique abre/fecha. */
function QuestionRow({
  number,
  data,
  open,
  onToggle,
}: {
  number: number;
  data: unknown;
  open: boolean;
  onToggle: () => void;
}) {
  const parsed = quizQuestionSchema.safeParse(data);
  return (
    <button type="button" className="quiz-row" aria-expanded={open} onClick={onToggle}>
      <span className="quiz-number">{number}</span>
      <span className="quiz-row-text">
        {parsed.success ? parsed.data.question : "Pergunta fora do formato (os tablets ignoram)"}
      </span>
      {parsed.success && (
        <span className="quiz-letter quiz-letter-correct" title="Alternativa certa">
          {LETTERS[parsed.data.correct]}
        </span>
      )}
      <span className="quiz-row-chevron" aria-hidden="true">
        {open ? "▴" : "▾"}
      </span>
    </button>
  );
}

/** Pergunta aberta, como aparece no tablet: A–D com a certa em verde, e a explicação. */
function QuestionView({ data, actions }: { data: unknown; actions: ReactNode }) {
  const parsed = quizQuestionSchema.safeParse(data);
  if (!parsed.success)
    return (
      <div className="quiz-view">
        <div className="quiz-head">
          <p className="form-error">Esta pergunta está fora do formato do quiz.</p>
          {actions}
        </div>
      </div>
    );
  const q = parsed.data;
  return (
    <div className="quiz-view">
      <div className="quiz-head">
        <p className="quiz-question">{q.question}</p>
        {actions}
      </div>
      <ul className="quiz-options">
        {q.options.map((o, i) => (
          <li
            key={i}
            className={i === q.correct ? "quiz-option quiz-option-correct" : "quiz-option"}
          >
            <span className="quiz-letter">{LETTERS[i]}</span> {o}
            {i === q.correct && <span className="sr-only"> (certa)</span>}
          </li>
        ))}
      </ul>
      <p className="quiz-explanation">{q.explanation}</p>
    </div>
  );
}

function QuestionForm({
  title,
  initial,
  busy,
  onSave,
  onCancel,
}: {
  title: string;
  initial: QuizDraft;
  busy: boolean;
  onSave: (value: unknown) => Promise<void>;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<DraftErrors>({});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = checkDraft(draft);
    if (!r.ok) return setErrors(r.errors);
    setErrors({});
    void onSave(r.value);
  };
  const setOption = (i: number, v: string) =>
    setDraft((d) => ({ ...d, options: d.options.map((o, j) => (j === i ? v : o)) }));

  return (
    <form className="card quiz-form" onSubmit={submit} noValidate>
      <h3 className="section-title">{title}</h3>
      <label className="field">
        <span className="field-label">Pergunta</span>
        <textarea
          className="input"
          rows={2}
          maxLength={QUESTION_MAX}
          value={draft.question}
          onChange={(e) => setDraft({ ...draft, question: e.target.value })}
        />
        <Counter value={draft.question} max={QUESTION_MAX} />
        <FieldError text={errors.question} />
      </label>

      <fieldset className="field quiz-fieldset">
        <legend className="field-label">Alternativas (marque a certa)</legend>
        {draft.options.map((o, i) => (
          <div key={i} className="quiz-option-row">
            <label className="quiz-correct">
              <input
                type="radio"
                name="correct"
                checked={draft.correct === i}
                onChange={() => setDraft({ ...draft, correct: i })}
              />
              <span className="quiz-letter">{LETTERS[i]}</span>
            </label>
            <input
              className="input"
              maxLength={OPTION_MAX}
              value={o}
              onChange={(e) => setOption(i, e.target.value)}
              aria-label={`Alternativa ${LETTERS[i]}`}
            />
          </div>
        ))}
        <FieldError text={errors.options ?? errors.correct} />
      </fieldset>

      <label className="field">
        <span className="field-label">Explicação (aparece depois da resposta)</span>
        <textarea
          className="input"
          rows={3}
          maxLength={EXPLANATION_MAX}
          value={draft.explanation}
          onChange={(e) => setDraft({ ...draft, explanation: e.target.value })}
        />
        <Counter value={draft.explanation} max={EXPLANATION_MAX} />
        <FieldError text={errors.explanation} />
      </label>

      <div className="form-actions">
        <button type="button" className="button" onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
        <button type="submit" className="button button-primary" disabled={busy}>
          {busy ? "Salvando…" : "Salvar pergunta"}
        </button>
      </div>
    </form>
  );
}

function Counter({ value, max }: { value: string; max: number }) {
  return (
    <span className="field-hint">
      {value.trim().length}/{max}
    </span>
  );
}

function FieldError({ text }: { text: string | undefined }) {
  return text ? <span className="form-error">{text}</span> : null;
}
