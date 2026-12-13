import type { Website } from './Website.ts';
import {addToList, removeFromList} from '../../../../packages/framework/src/utils/listHandler.ts'

export class Review {
    private _id: number | null;
    private _text: string;
    private _websites: Website[];

    constructor(
        text: string,
        websites: Website[] = [],
        id: number | null = null,
    ) {
        this._id = id;
        this._text = text;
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

    // --- text ---
    get text(): string {
        return this._text;
    }

    set text(value: string) {
        if (value.trim() === '') {
            throw new Error('Le texte ne peut pas être vide');
        }
        this._text = value;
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