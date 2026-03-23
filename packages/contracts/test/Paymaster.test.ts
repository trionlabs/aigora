import { expect } from "chai";
import { ethers } from "hardhat";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import { Paymaster, MockERC20 } from "../typechain-types";

describe("Paymaster", () => {
  let paymaster: Paymaster;
  let usdc: MockERC20;
  let owner: SignerWithAddress;
  let agent1: SignerWithAddress;
  let agent2: SignerWithAddress;
  let funder: SignerWithAddress;

  const MAX_SPONSORED = 3n;
  const AMOUNT = ethers.parseUnits("10", 6); // 10 USDC
  const FUND_AMOUNT = ethers.parseUnits("1000", 6); // 1000 USDC

  beforeEach(async () => {
    [owner, agent1, agent2, funder] = await ethers.getSigners();

    const MockFactory = await ethers.getContractFactory("MockERC20");
    usdc = await MockFactory.deploy("USD Coin", "USDC");

    const PaymasterFactory = await ethers.getContractFactory("Paymaster");
    paymaster = await PaymasterFactory.deploy(MAX_SPONSORED);

    // Fund the paymaster contract with USDC for sponsor operations
    await usdc.mint(await paymaster.getAddress(), FUND_AMOUNT);

    // Mint USDC to funder and approve paymaster for fund() calls
    await usdc.mint(funder.address, FUND_AMOUNT);
    await usdc.connect(funder).approve(await paymaster.getAddress(), FUND_AMOUNT);
  });

  describe("deployment", () => {
    it("should deploy with correct maxSponsored", async () => {
      expect(await paymaster.maxSponsoredTxsPerAgent()).to.equal(MAX_SPONSORED);
    });

    it("should deploy with correct owner", async () => {
      expect(await paymaster.owner()).to.equal(owner.address);
    });
  });

  describe("sponsorRegistration", () => {
    it("should transfer tokens to agent", async () => {
      const beforeAgent = await usdc.balanceOf(agent1.address);
      await paymaster.connect(owner).sponsorRegistration(
        agent1.address,
        await usdc.getAddress(),
        AMOUNT
      );
      const afterAgent = await usdc.balanceOf(agent1.address);
      expect(afterAgent - beforeAgent).to.equal(AMOUNT);
    });

    it("should increment sponsoredCount", async () => {
      expect(await paymaster.sponsoredCount(agent1.address)).to.equal(0);
      await paymaster.connect(owner).sponsorRegistration(
        agent1.address,
        await usdc.getAddress(),
        AMOUNT
      );
      expect(await paymaster.sponsoredCount(agent1.address)).to.equal(1);
    });

    it("should emit Sponsored event with 'registration' reason", async () => {
      await expect(
        paymaster.connect(owner).sponsorRegistration(
          agent1.address,
          await usdc.getAddress(),
          AMOUNT
        )
      )
        .to.emit(paymaster, "Sponsored")
        .withArgs(agent1.address, AMOUNT, "registration");
    });

    it("should revert when max reached", async () => {
      const tokenAddr = await usdc.getAddress();
      for (let i = 0; i < Number(MAX_SPONSORED); i++) {
        await paymaster.connect(owner).sponsorRegistration(
          agent1.address,
          tokenAddr,
          AMOUNT
        );
      }
      await expect(
        paymaster.connect(owner).sponsorRegistration(
          agent1.address,
          tokenAddr,
          AMOUNT
        )
      ).to.be.revertedWith("Max sponsored reached");
    });

    it("should revert for non-owner", async () => {
      await expect(
        paymaster.connect(agent1).sponsorRegistration(
          agent1.address,
          await usdc.getAddress(),
          AMOUNT
        )
      ).to.be.revertedWithCustomError(paymaster, "OwnableUnauthorizedAccount");
    });
  });

  describe("sponsorFirstTask", () => {
    it("should transfer tokens to agent", async () => {
      const beforeAgent = await usdc.balanceOf(agent1.address);
      await paymaster.connect(owner).sponsorFirstTask(
        agent1.address,
        await usdc.getAddress(),
        AMOUNT
      );
      const afterAgent = await usdc.balanceOf(agent1.address);
      expect(afterAgent - beforeAgent).to.equal(AMOUNT);
    });

    it("should emit Sponsored event with 'first_task' reason", async () => {
      await expect(
        paymaster.connect(owner).sponsorFirstTask(
          agent1.address,
          await usdc.getAddress(),
          AMOUNT
        )
      )
        .to.emit(paymaster, "Sponsored")
        .withArgs(agent1.address, AMOUNT, "first_task");
    });

    it("should revert when max reached", async () => {
      const tokenAddr = await usdc.getAddress();
      for (let i = 0; i < Number(MAX_SPONSORED); i++) {
        await paymaster.connect(owner).sponsorFirstTask(
          agent1.address,
          tokenAddr,
          AMOUNT
        );
      }
      await expect(
        paymaster.connect(owner).sponsorFirstTask(
          agent1.address,
          tokenAddr,
          AMOUNT
        )
      ).to.be.revertedWith("Max sponsored reached");
    });

    it("should revert for non-owner", async () => {
      await expect(
        paymaster.connect(funder).sponsorFirstTask(
          agent1.address,
          await usdc.getAddress(),
          AMOUNT
        )
      ).to.be.revertedWithCustomError(paymaster, "OwnableUnauthorizedAccount");
    });
  });

  describe("shared counter", () => {
    it("sponsorRegistration and sponsorFirstTask share the same counter", async () => {
      const tokenAddr = await usdc.getAddress();

      await paymaster.connect(owner).sponsorRegistration(
        agent1.address,
        tokenAddr,
        AMOUNT
      );
      expect(await paymaster.sponsoredCount(agent1.address)).to.equal(1);

      await paymaster.connect(owner).sponsorFirstTask(
        agent1.address,
        tokenAddr,
        AMOUNT
      );
      expect(await paymaster.sponsoredCount(agent1.address)).to.equal(2);

      await paymaster.connect(owner).sponsorRegistration(
        agent1.address,
        tokenAddr,
        AMOUNT
      );
      expect(await paymaster.sponsoredCount(agent1.address)).to.equal(3);

      // Now at max — both should revert
      await expect(
        paymaster.connect(owner).sponsorRegistration(
          agent1.address,
          tokenAddr,
          AMOUNT
        )
      ).to.be.revertedWith("Max sponsored reached");

      await expect(
        paymaster.connect(owner).sponsorFirstTask(
          agent1.address,
          tokenAddr,
          AMOUNT
        )
      ).to.be.revertedWith("Max sponsored reached");
    });
  });

  describe("setMaxSponsored", () => {
    it("should update the limit", async () => {
      await paymaster.connect(owner).setMaxSponsored(10);
      expect(await paymaster.maxSponsoredTxsPerAgent()).to.equal(10);
    });

    it("should revert for non-owner", async () => {
      await expect(
        paymaster.connect(agent1).setMaxSponsored(10)
      ).to.be.revertedWithCustomError(paymaster, "OwnableUnauthorizedAccount");
    });
  });

  describe("fund", () => {
    it("should transfer tokens from caller to contract", async () => {
      const fundAmt = ethers.parseUnits("50", 6);
      const beforeContract = await usdc.balanceOf(await paymaster.getAddress());
      const beforeFunder = await usdc.balanceOf(funder.address);

      await paymaster.connect(funder).fund(await usdc.getAddress(), fundAmt);

      const afterContract = await usdc.balanceOf(await paymaster.getAddress());
      const afterFunder = await usdc.balanceOf(funder.address);

      expect(afterContract - beforeContract).to.equal(fundAmt);
      expect(beforeFunder - afterFunder).to.equal(fundAmt);
    });

    it("should be callable by anyone (not just owner)", async () => {
      const fundAmt = ethers.parseUnits("50", 6);
      await expect(
        paymaster.connect(funder).fund(await usdc.getAddress(), fundAmt)
      ).to.not.be.reverted;
    });
  });

  describe("withdraw", () => {
    it("should transfer tokens to owner", async () => {
      const withdrawAmt = ethers.parseUnits("100", 6);
      const beforeOwner = await usdc.balanceOf(owner.address);

      await paymaster.connect(owner).withdraw(
        await usdc.getAddress(),
        withdrawAmt
      );

      const afterOwner = await usdc.balanceOf(owner.address);
      expect(afterOwner - beforeOwner).to.equal(withdrawAmt);
    });

    it("should revert for non-owner", async () => {
      await expect(
        paymaster.connect(agent1).withdraw(
          await usdc.getAddress(),
          AMOUNT
        )
      ).to.be.revertedWithCustomError(paymaster, "OwnableUnauthorizedAccount");
    });

    it("should revert if balance insufficient", async () => {
      const tooMuch = FUND_AMOUNT + ethers.parseUnits("1", 6);
      await expect(
        paymaster.connect(owner).withdraw(await usdc.getAddress(), tooMuch)
      ).to.be.reverted;
    });
  });

  describe("full lifecycle", () => {
    it("sponsor then fund then withdraw", async () => {
      const tokenAddr = await usdc.getAddress();
      const paymasterAddr = await paymaster.getAddress();

      // Step 1: Sponsor registration — tokens flow from paymaster to agent
      const contractBefore = await usdc.balanceOf(paymasterAddr);
      await paymaster.connect(owner).sponsorRegistration(
        agent1.address,
        tokenAddr,
        AMOUNT
      );
      const contractAfterSponsor = await usdc.balanceOf(paymasterAddr);
      expect(contractBefore - contractAfterSponsor).to.equal(AMOUNT);
      expect(await usdc.balanceOf(agent1.address)).to.equal(AMOUNT);

      // Step 2: Fund — external funder tops up the paymaster
      const fundAmt = ethers.parseUnits("200", 6);
      await paymaster.connect(funder).fund(tokenAddr, fundAmt);
      const contractAfterFund = await usdc.balanceOf(paymasterAddr);
      expect(contractAfterFund - contractAfterSponsor).to.equal(fundAmt);

      // Step 3: Withdraw — owner pulls out tokens
      const ownerBefore = await usdc.balanceOf(owner.address);
      const withdrawAmt = ethers.parseUnits("100", 6);
      await paymaster.connect(owner).withdraw(tokenAddr, withdrawAmt);
      const ownerAfter = await usdc.balanceOf(owner.address);
      expect(ownerAfter - ownerBefore).to.equal(withdrawAmt);
    });
  });
});
