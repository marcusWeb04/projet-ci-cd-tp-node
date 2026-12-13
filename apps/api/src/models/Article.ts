import type { Book } from './Book.ts';
import type { Website } from './Website.ts';
import {addToList, removeFromList} from '../../../../packages/framework/src/utils/listHandler.ts'

export class Article {
    private _id: number | null;
    private _name: string;
    private _websites: Website[];
    private _books: Book[];

    constructor(
        name: string,
        websites: Website[] = [],
        books: Book[] = [],
        id: number | null = null,
    ) {
        this._id = id;
        this._name = name;
        this._websites = websites;
        this._books = books;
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
    get name(): string {
        return this._name;
    }

    set name(value: string) {
        if (value.trim() === '') {
            throw new Error('Le nom ne peut pas être vide');
        }
        this._name = value;
    }

    // --- websites ---
    get websites(): Website[] {
        return this._websites;
    }

    set websites(value: Website[]) {
        this._websites = value;
    }

    addWebsite(website: Website): void {
        this._websites = addToList(this._websites, website);
    }

    removeWebsite(website: Website): void {
        this._websites = removeFromList(this._websites, website);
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
}