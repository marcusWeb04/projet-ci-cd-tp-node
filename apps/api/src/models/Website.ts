import type { Article } from './Article.ts';
import {addToList, removeFromList} from '../../../../packages/framework/src/utils/listHandler.ts'

export class Website {
    private _id: number | null;
    private _name: string;
    private _articles: Article[];

    constructor(
        name: string,
        articles: Article[] = [],
        id: number | null = null,
    ) {
        this._id = id;
        this._name = name;
        this._articles = articles;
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

    // --- articles ---
    get articles(): Article[] {
        return this._articles;
    }

    set articles(value: Article[]) {
        this._articles = value;
    }

    addArticle(article: Article): void {
        this._articles = addToList(this._articles, article);
    }

    removeArticle(article: Article): void {
        this._articles = removeFromList(this._articles, article);
    }

    toJSON() {
        return {
            id: this._id,
            name: this._name,
            articles: this._articles.map((a) => a.id),
        };
    }
}