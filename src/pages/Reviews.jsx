import { useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AccountLayout, { Pagination } from '../components/AccountLayout';
import { GameReviewBox } from '../components/GameAccount';
import ReviewFeedCard from '../components/ReviewFeedCard';
import ApiFeedback from '../components/ApiFeedback';
import { useAuth } from '../context/auth-context';
import { useAccountData } from '../hooks/useAccountData';
import { findGame, loadReviews } from '../services/account';
import '../styles/reviews.css';

const positiveInt = (value, max = Infinity) => {
    const number = Number(value);
    return Number.isSafeInteger(number) && number > 0 && number <= max ? number : undefined;
};

export default function Reviews() {
    const { user, loading: authLoading } = useAuth();
    const [params, setParams] = useSearchParams();
    const userId = user?.id;
    const rawgId = positiveInt(params.get('jogo'));
    const page = positiveInt(params.get('page'), 10000) ?? 1;
    const requestedOrder = params.get('ordem');
    const order = requestedOrder === 'antigas' ? 'antigas' : requestedOrder === 'populares' ? 'populares' : 'recentes';
    const mine = params.get('aba') === 'minhas';

    // Monta a URL mantendo o filtro de jogo; mudar aba/ordem volta para a página 1.
    const query = (changes = {}) => {
        const next = {
            ...(rawgId ? { jogo: String(rawgId) } : {}),
            ...(mine ? { aba: 'minhas' } : {}),
            ...(order !== 'recentes' ? { ordem: order } : {}),
            ...changes,
        };
        return Object.fromEntries(Object.entries(next).filter(([, value]) => value));
    };
    const href = (changes) => `/reviews?${new URLSearchParams(query(changes))}`;

    const load = useCallback(async () => {
        if (authLoading || (mine && !userId)) return null;
        const [reviews, game] = await Promise.all([
            loadReviews(page, mine ? userId : undefined, rawgId, order),
            rawgId ? findGame(rawgId).catch(() => null) : Promise.resolve(null),
        ]);
        return { ...reviews, game };
    }, [authLoading, page, mine, userId, rawgId, order]);
    const { data, loading, error, reload } = useAccountData(`reviews:${userId}:${mine}:${rawgId}:${order}:${page}`, load);

    const emptyText = mine
        ? 'Você ainda não avaliou nenhum jogo. Abra um jogo e deixe sua nota.'
        : rawgId ? 'Nenhum jogador avaliou este jogo ainda.' : 'Ainda não há reviews.';

    return (
        <AccountLayout title="" requireLogin={mine}>
            <div className="reviews-band" aria-hidden="true"></div>

            <div className="reviews-wrap">
                <nav className="reviews-tabs" aria-label="Seções de reviews">
                    {rawgId ? (
                        <>
                            <Link to={`/jogo/${rawgId}`}>Visão Geral</Link>
                            <Link to={href({ aba: '' })} className="active" aria-current="page">Reviews</Link>
                        </>
                    ) : (
                        <>
                            <Link to={href({ aba: '' })} className={!mine ? 'active' : undefined}
                                aria-current={!mine ? 'page' : undefined}>Comunidade</Link>
                            {user
                                ? <Link to={href({ aba: 'minhas' })} className={mine ? 'active' : undefined}
                                    aria-current={mine ? 'page' : undefined}>Minhas reviews</Link>
                                : <Link to="/login?voltar=%2Freviews%3Faba%3Dminhas">Minhas reviews</Link>}
                        </>
                    )}
                </nav>

                <section className="reviews-panel">
                    <h1 className="reviews-title">{mine ? 'Minhas reviews' : 'Reviews'}</h1>
                    {rawgId && <p className="reviews-sub">{data?.game?.nome || 'Este jogo'}</p>}
                    <hr />

                    {rawgId && <GameReviewBox rawgId={rawgId} onChanged={reload} />}

                    {rawgId && <h2 className="reviews-section-title">Reviews dos jogadores</h2>}

                    <div className="reviews-toolbar">
                        <span>{rawgId && <Link to="/reviews">Ver todas as reviews</Link>}</span>
                        <label className="account-order">Ordenar por
                            <select className="account-select" value={order}
                                onChange={(event) => {
                                    const value = event.target.value;
                                    setParams(query({ ordem: value === 'recentes' ? '' : value, page: '' }));
                                }}>
                                <option value="recentes">Mais recentes</option>
                                <option value="populares">Mais populares</option>
                                <option value="antigas">Mais antigas</option>
                            </select>
                        </label>
                    </div>

                    <ApiFeedback loading={loading} error={error} onRetry={reload} />

                    {data && (
                        <>
                            {!data.items.length && <p className="account-empty">{emptyText}</p>}
                            <div className="feed-list">
                                {data.items.map((review) => <ReviewFeedCard key={review.id} review={review} />)}
                            </div>
                            <Pagination page={page} count={data.count} onChange={(next) => setParams(query({ page: String(next) }))} />
                        </>
                    )}
                </section>
            </div>
        </AccountLayout>
    );
}