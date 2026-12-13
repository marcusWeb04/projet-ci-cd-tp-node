import type { Book } from './Book.ts';
import type { Article } from './Article.ts';
import type { Review } from './Reviews.ts';
import type { Website } from './Website.ts';
import {addToList, removeFromList} from '../../../../packages/framework/src/utils/listHandler.ts'

export class Author {
    private _id: number | null;
    private _name: string | null;
    private _books: Book[];
    private _articles: Article[];
    private _reviews: Review[];
    private _websites: Website[];

    constructor(
        name: string | null = null,
        books: Book[] = [],
        articles: Article[] = [],
        reviews: Review[] = [],
        websites: Website[] = [],
        id: number | null = null,
    ) {
        this._id = id;
        this._name = name;
        this._books = books;
        this._articles = articles;
        this._reviews = reviews;
        this._websites = websites;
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

    // --- books ---
    get books(): Book[] {
        return this._books;
    }

    addBook(book: Book): void {
        this._books = addToList(this._books, book);
    }

    removeBook(book: Book): void {
        this._books = removeFromList(this._books, book);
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

    // --- websites ---
    get websites(): Website[] {
        return this._websites;
    }

    addWebsite(website: Website): void {
        this._websites = addToList(this._websites, website);
    }

    removeWebsite(website: Website): void {
        this._websites = removeFromList(this._websites, website);
    }
}