

export class Money {
    constructor (private readonly amount: number) {
        if(this.amount < 0) {
            throw new Error("Amount cannot be negative");
        }
    }

    getValue(): number {
        return this.amount;
    }
}