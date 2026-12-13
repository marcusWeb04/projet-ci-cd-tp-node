import type { Author } from './Author.ts';
import type { Article } from './Article.ts';
import type { Review } from './Reviews.ts';
import { addToList, removeFromList } from '../../../../packages/framework/src/utils/listHandler.ts';

export class Book {
    private _id: number | null;
    private _name: string | null;
    private _authors: Author[];
    private _articles: Article[];
    private _reviews: Review[];

    constructor(
        name: string | null = null,
        authors: Author[] = [],
        articles: Article[] = [],
        reviews: Review[] = [],
        id: number | null = null,
    ) {
        this._id = id;
        this._name = name;
        this._authors = authors;
        this._articles = articles;
        this._reviews = reviews;
    }

    // --- id ---
    get id(): number | null {
        return this._id;
    }

    set id(value: number | null) {
        if (this._id !== null && value !== this._id) {
            throw new Error("L'id est déjà défini et ne peut pas être modifié");
        }
        this._id = value;
    }

    // --- name ---
    get name(): string | null {
        return this._name;
    }

    set name(value: string | null) {
        this._name = value;
    }

    // --- authors ---
    get authors(): Author[] {
        return this._authors;
    }

    addAuthor(author: Author): void {
        this._authors = addToList(this._authors, author);
    }

    removeAuthor(author: Author): void {
        this._authors = removeFromList(this._authors, author);
    }

    // --- articles ---
    get articles(): Article[] {
        return this._articles;
    }

    addArticle(article: Article): void {
        this._articles = addToList(this._articles, article);
    }

    removeArticle(article: Article): void {
        this._articles = removeFromList(this._articles, article);
    }

    // --- reviews ---
    get reviews(): Review[] {
        return this._reviews;
    }

    addReview(review: Review): void {
        this._reviews = addToList(this._reviews, review);
    }

    removeReview(review: Review): void {
        this._reviews = removeFromList(this._reviews, review);
    }
}