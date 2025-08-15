import { configDotenv } from "dotenv";
import {
    AccountId,
    PrivateKey,
    Client,
    TokenCreateTransaction,
    TokenType,
    TokenSupplyType,
    TransferTransaction,
    AccountBalanceQuery,
    TokenAssociateTransaction,
    AccountCreateTransaction,
    Hbar
} from "@hashgraph/sdk"
configDotenv();


const setUpENVs = () => {
    const operatorId = AccountId.fromString(process.env.OPERATOR_ID);
    const operatorKey = PrivateKey.fromString(process.env.OPERATOR_PVKEY);
    // const treasuryId = AccountId.fromString(process.env.TREASURY_ID);
    // const treasuryKey = PrivateKey.fromString(process.env.TREASURY_PVKEY);
    // const aliceId = AccountId.fromString(process.env.ALICE_ID);
    // const aliceKey = PrivateKey.fromString(process.env.ALICE_PVKEY);

    const client = Client.forTestnet().setOperator(operatorId, operatorKey);
    return { client, operatorId, operatorKey }
}

const createFungibleToken = async () => {
    const { client, operatorId, operatorKey, treasuryId, treasuryKey, aliceId, aliceKey } = setUpENVs()

    // console.log("ENV data: ", operatorId, operatorKey)
    const supplyKey = PrivateKey.generateECDSA();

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
    console.log("New Account Id: ", newAccountId)

    console.log(`Hedera Account created: ${newAccountId}`);
    console.log(`EVM Address: 0x${newPublicKey.toEvmAddress()}`);

    // console.log("Supply Key: ", supplyKey)

    let tokenCreateTx = await new TokenCreateTransaction()
        .setTokenName("Hedera Test Token")
        .setTokenSymbol("HTT")
        .setTokenType(TokenType.FungibleCommon)
        .setDecimals(2)
        .setInitialSupply(10000)
        .setTreasuryAccountId(operatorId)
        .setSupplyType(TokenSupplyType.Infinite)
        .setSupplyKey(supplyKey)
        .freezeWith(client)


    let tokenCreateSign = await tokenCreateTx.sign(operatorKey);
    let tokenCreateSubmit = await tokenCreateSign.execute(client);
    let tokenCreateRx = await tokenCreateSubmit.getReceipt(client);
    let tokenId = tokenCreateRx.tokenId;
    console.log(`- Created token with ID: ${tokenId} \n`);

    //TOKEN ASSOCIATION WITH ALICE's ACCOUNT
    let associateAliceTx = await new TokenAssociateTransaction()
        .setAccountId(newAccountId)
        .setTokenIds([tokenId])
        .freezeWith(client)
        .sign(newPrivateKey);
    let associateAliceTxSubmit = await associateAliceTx.execute(client);
    let associateAliceRx = await associateAliceTxSubmit.getReceipt(client);
    console.log(`- Token association with Alice's account: ${associateAliceRx.status} \n`);

    //BALANCE CHECK
    var balanceCheckTx = await new AccountBalanceQuery().setAccountId(operatorId).execute(client);
    console.log(`- Treasury balance: ${balanceCheckTx.tokens._map.get(tokenId.toString())} units of token ID ${tokenId}`);
    var balanceCheckTx = await new AccountBalanceQuery().setAccountId(newAccountId).execute(client);
    console.log(`- Alice's balance: ${balanceCheckTx.tokens._map.get(tokenId.toString())} units of token ID ${tokenId}`);

    //TRANSFER STABLECOIN FROM TREASURY TO ALICE
    let tokenTransferTx = await new TransferTransaction()
        .addTokenTransfer(tokenId, operatorId, -10)
        .addTokenTransfer(tokenId, newAccountId, 10)
        .freezeWith(client)
        .sign(operatorKey);
    let tokenTransferSubmit = await tokenTransferTx.execute(client);
    let tokenTransferRx = await tokenTransferSubmit.getReceipt(client);
    console.log(`\n- Stablecoin transfer from Treasury to Alice: ${tokenTransferRx.status} \n`);

    var balanceCheckTx = await new AccountBalanceQuery().setAccountId(operatorId).execute(client);
    console.log(`- Treasury balance: ${balanceCheckTx.tokens._map.get(tokenId.toString())} units of token ID ${tokenId}`);
    var balanceCheckTx = await new AccountBalanceQuery().setAccountId(newAccountId).execute(client);
    console.log(`- Alice's balance: ${balanceCheckTx.tokens._map.get(tokenId.toString())} units of token ID ${tokenId}`);
}

createFungibleToken().catch((error) => {
    console.error("Error in main:", error);
    process.exit(1);
});