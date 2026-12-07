import type { Author } from './Author.ts';
import type { Article } from './Article.ts';
import type { Review } from './Reviews.ts';
import { addToList,removeFromList } from '../Utils/listHandler.ts';

export class Book {
    private _id: number | null;
    private _name: string | null;
    private authors: Author[];
    private articles: Article[];
    private reviews: Review[];

    constructor(
        name: string,
        authors: Author[] = [],
        articles: Article[] = [],
        reviews: Review[] = [],
        id: number | null = null,
    ) {
        this._id = id;
        this._name = name;
        this.authors = authors;
        this.articles = articles;
        this.reviews = reviews;
    }

    get id(): number | null {
        return this._id;
    }

    set id(value: number | null) {
        if (this._id !== null && value !== this._id) {
            throw new Error("L'id est déjà défini et ne peut pas être modifié");
        }
        this._id = value;
    }

    get name(): string | null {
        return this._name;
    }

    set name(value: string|null){
        this._name = value;
    }

    // Auteur
    get author(): Author[]
    {
        return this.author;
    }

    addAuthor(author: Author)
    {
        addToList(this.authors,author)
    }

    deleteAuthor(author: Author)
    {
        removeFromList(this.author,author);
    }

    // Article
    get article(): Article[]
    {
        return this.article;
    }

    addArticle(article: Article)
    {
        addToList(this.article, article);
    }

    deleteArticle(article: Article)
    {
        removeFromList(this.articles, article);
    }

    // Revue
    get rewiew(): Review[]
    {
        return this.reviews;
    }

    addReview(review: Review)
    {
        addToList(this.reviews, review);
    }

    deleteReview(review: Review)
    {
        removeFromList(this.reviews, review);
    }
}