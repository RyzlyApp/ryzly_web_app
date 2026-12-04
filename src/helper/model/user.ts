import { IChallenge } from "./challenge";

export interface IUser {
    ryzlyPoints: number;
    achievements: string[];
    badgeLevel: string[];
    _id: string;
    isDeleted: false;
    createdAt: string;
    updatedAt: string;
    email: string;
    interests?: string[];
    isCoach: true;
    skills: string[];
    Interests: string[];
    about: string;
    fullName: string;
    firstName: string;
    lastName: string;
    profilePicture: string;
    track: string;
    country: string;
    userType: string;
    companyName: string;
    phone: string;
    username: string;
    challenges: IChallenge[];
    facebookUsername: string;
    twitterUsername: string;
    instagramUsername: string;
    LinkedinUsername: string;
    tiktokUsername: string;
    website: string;
    referralSource?: string;
}

export interface IProfile {
    email?: string;
    phone: string;
    country: string;
    username: string;
    skills: Array<string>;
    interests: Array<string>;
    about: string;
    fullName?: string;
    firstName: string;
    lastName: string;
    companyName: string;
    profilePicture?: string;
    track: string;
    facebookUsername: string;
    twitterUsername: string;
    instagramUsername: string;
    LinkedinUsername: string;
    tiktokUsername: string;
    website: string;
    referralSource?: string;
}

export interface IOrganisation {
    name: string;
    industry: string;
    website: string;
    email: string;
    profilePicture?: string;
    facebookUsername?: string;
    twitterUsername?: string;
    instagramUsername?: string;
    LinkedinUsername?: string;
    tiktokUsername?: string;
}

export interface IOrganisationDetails {
    _id: string;
    isDeleted: boolean;
    userId: string;
    name: string;
    industry: {
        _id: string;
        name: string;
        type: string;
        createdBy: string;
        updatedBy: string;
        createdAt: string;
        updatedAt: string;
    };
    website: string;
    email: string;
    slug: string;
    profilePicture: string;
    status: string;
    createdAt: string;
    updatedAt: string;
    facebookUsername?: string;
    twitterUsername?: string;
    instagramUsername?: string;
    LinkedinUsername?: string;
    tiktokUsername?: string;
}

export interface IUpdateProfile {
    email?: string;
    phone: string;
    website?: string;
    country: string;
    username?: string;
    skills: Array<string>;
    Interests?: Array<string>;
    about: string;
    fullName?: string;
    firstName: string;
    lastName: string;
    companyName?: string
    profilePicture?: string;
    track: string;
    facebookUsername?: string;
    twitterUsername?: string;
    instagramUsername?: string;
    LinkedinUsername?: string;
    tiktokUsername?: string; 
}
