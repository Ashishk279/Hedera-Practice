import { configDotenv } from "dotenv";
import {
    Hbar,
    Client,
    AccountId,
    PrivateKey,
    TokenType,
    TokenSupplyType,
    TokenMintTransaction,
    TransferTransaction,
    AccountBalanceQuery,
    TokenCreateTransaction,
    TokenAssociateTransaction,
    AccountCreateTransaction
} from "@hashgraph/sdk"
configDotenv();


const setUpENVs = async () => {
    const operatorId = AccountId.fromString(process.env.OPERATOR_ID);
    const operatorKey = PrivateKey.fromString(process.env.OPERATOR_PVKEY);

    const client = Client.forTestnet().setOperator(operatorId, operatorKey);

    // console.log(client)

    return { client, operatorId, operatorKey }
}


const createNonFungibleTokens = async () => {
    const { client, operatorId, operatorKey } = setUpENVs()
    const supplyKey = PrivateKey.generate();


    // Creating new Account 
    const newPrivateKey = PrivateKey.generateECDSA();
    const newPublicKey = newPrivateKey.publicKey;

    console.log("New Private Key: ", newPrivateKey.toString());
    console.log("New Public Key: ", newPublicKey.toString());

    const transaction = new AccountCreateTransaction()
        .setECDSAKeyWithAlias(newPublicKey)          // set the account key with alias
        .setInitialBalance(new Hbar(20));

    const txResponse = await transaction.execute(client);
    const receipt = await txResponse.getReceipt(client);
    const newAccountId = receipt.accountId;

    console.log(`Hedera Account created: ${newAccountId}`);
    console.log(`EVM Address: 0x${newPublicKey.toEvmAddress()}`);

    console.log("Waiting for Mirror Node to update...\n");
    await new Promise(resolve => setTimeout(resolve, 3000));


    const nftCreate = await new TokenCreateTransaction()
        .setTokenName("Hedera NFT Test")
        .setTokenSymbol("HNT")
        .setTokenType(TokenType.NonFungibleUnique)
        .setDecimals(0)
        .setInitialSupply(0)
        .setTreasuryAccountId(operatorId)
        .setSupplyType(TokenSupplyType.Finite)
        .setMaxSupply(250)
        .setSupplyKey(supplyKey)
        .freezeWith(client);


    const nftCreateTxSign = await nftCreate.sign(operatorKey);

    //Submit the transaction to a Hedera network
    const nftCreateSubmit = await nftCreateTxSign.execute(client);

    //Get the transaction receipt
    const nftCreateRx = await nftCreateSubmit.getReceipt(client);

    //Get the token ID
    const tokenId = nftCreateRx.tokenId;

    //Log the token ID
    console.log(`\nCreated NFT with Token ID: ` + tokenId);
    const maxTransactionFee = new Hbar(20);

    //IPFS content identifiers for which we will create a NFT
    const CID = [
        Buffer.from(
            "ipfs://bafyreiao6ajgsfji6qsgbqwdtjdu5gmul7tv2v3pd6kjgcw5o65b2ogst4/metadata.json"
        ),
        Buffer.from(
            "ipfs://bafyreic463uarchq4mlufp7pvfkfut7zeqsqmn3b2x3jjxwcjqx6b5pk7q/metadata.json"
        ),
        Buffer.from(
            "ipfs://bafyreihhja55q6h2rijscl3gra7a3ntiroyglz45z5wlyxdzs6kjh2dinu/metadata.json"
        ),
        Buffer.from(
            "ipfs://bafyreidb23oehkttjbff3gdi4vz7mjijcxjyxadwg32pngod4huozcwphu/metadata.json"
        ),
        Buffer.from(
            "ipfs://bafyreie7ftl6erd5etz5gscfwfiwjmht3b52cevdrf7hjwxx5ddns7zneu/metadata.json"
        ),
    ];

    const mintTx = new TokenMintTransaction()
        .setTokenId(tokenId)
        .setMetadata(CID) //Batch minting - UP TO 10 NFTs in single tx
        .setMaxTransactionFee(maxTransactionFee)
        .freezeWith(client);

    //Sign the transaction with the supply key
    const mintTxSign = await mintTx.sign(supplyKey);

    //Submit the transaction to a Hedera network
    const mintTxSubmit = await mintTxSign.execute(client);

    //Get the transaction receipt
    const mintRx = await mintTxSubmit.getReceipt(client);

    //Log the serial number
    console.log(
        "Created NFT " + tokenId + " with serial number: " + mintRx.serials + "\n"
    );

    //Create the associate transaction and sign with Alice's key
    const associateAliceTx = await new TokenAssociateTransaction()
        .setAccountId(newAccountId)
        .setTokenIds([tokenId])
        .freezeWith(client)
        .sign(accountPrivateKey);

    //Submit the transaction to a Hedera network
    const associateAliceTxSubmit = await associateAliceTx.execute(client);

    //Get the transaction receipt
    const associateAliceRx = await associateAliceTxSubmit.getReceipt(client);

    //Confirm the transaction was successful
    console.log(
        `NFT association with Alice's account: ${associateAliceRx.status}\n`
    );


    // Check the balance before the transfer for the treasury account
    var balanceCheckTx = await new AccountBalanceQuery()
        .setAccountId(operatorId)
        .execute(client);
    console.log(
        `Treasury balance: ${balanceCheckTx.tokens._map.get(
            tokenId.toString()
        )} NFTs of ID ${tokenId}`
    );

    // Check the balance before the transfer for Alice's account
    var balanceCheckTx = await new AccountBalanceQuery()
        .setAccountId(newAccountId)
        .execute(client);
    console.log(
        `Alice's balance: ${balanceCheckTx.tokens._map.get(
            tokenId.toString()
        )} NFTs of ID ${tokenId}`
    );

    // Transfer the NFT from treasury to Alice
    // Sign with the treasury key to authorize the transfer
    const tokenTransferTx = await new TransferTransaction()
        .addNftTransfer(tokenId, 1, operatorId, newAccountId)
        .freezeWith(client)
        .sign(operatorKey);

    const tokenTransferSubmit = await tokenTransferTx.execute(client);
    const tokenTransferRx = await tokenTransferSubmit.getReceipt(client);

    console.log(
        `\nNFT transfer from Treasury to Alice: ${tokenTransferRx.status} \n`
    );

    // Check the balance of the treasury account after the transfer
    var balanceCheckTx = await new AccountBalanceQuery()
        .setAccountId(operatorId)
        .execute(client);
    console.log(
        `Treasury balance: ${balanceCheckTx.tokens._map.get(
            tokenId.toString()
        )} NFTs of ID ${tokenId}`
    );

    // Check the balance of Alice's account after the transfer
    var balanceCheckTx = await new AccountBalanceQuery()
        .setAccountId(newAccountId)
        .execute(client);
    console.log(
        `Alice's balance: ${balanceCheckTx.tokens._map.get(
            tokenId.toString()
        )} NFTs of ID ${tokenId}`
    );

}


createNonFungibleTokens().catch((error) => {
    console.error("Error in main:", error);
    process.exit(1);
});