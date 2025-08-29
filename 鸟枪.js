const { ethers } = require("ethers");
const readline = require("readline");
  console.log(`=====================欢迎使用X链机器人`);
  console.log(`=====================推特@very_cute_pkl`);
  console.log(`=====================请在使用前设置好`);
  console.log(`=====================RPC----ankr提供----swap用potato`);
  console.log(`=====================私钥(自我电脑设置)`);
  console.log(`=====================你想购的CA`);
  console.log(`=====================经过测试交易在3-6s内完成`);
  console.log(`=====================可以疯狂发送交易来伪狙击`);
  console.log(`=====================购入前请授权`);
  console.log(`=====================流程:授权-->购入-->去wallet出售`);
  console.log(`=====================指令出售有问题请误用`);
  console.log(`=====================TG:cliacall`);
  console.log(`=====================欢迎找我玩`);
// 创建命令行交互接口
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// ===================== 配置区 =====================
const PRIVATE_KEY = ""; // 私钥
const CHAIN_ID = "196"; // XLayer主网链ID
const RPC_URL = "";

// 合约地址 - 请确保目标代币地址与OKB地址不同！
const OKB_CONTRACT_ADDRESS = "0xe538905cf8410324e03A5A23C1c177a474D59b2b"; // OKB合约地址
const TARGET_TOKEN_ADDRESS = "0xe6a92627f214352f0b156335742c25fce567d118"; // 目标代币CA（请修改为您要购买的代币地址）
const POTATO_SWAP_ROUTER_ADDRESS = "0x881fB2f98c13d521009464e7D1CBf16E1b394e8E"; // PotatoSwap Router地址
//const DYOR_SWAP_router_address = "0x1E690F24F704672e44255013C2cB22FC04c46036"; //DYOR
// 交易配置
const GAS_LIMIT = 6000000; // 高Gas Limit以确保交易快速确认
const DEFAULT_GAS_PRICE_GWEI = 0.9; // 默认Gas价格
const SLIPPAGE_PERCENTAGE = 10; // 滑点百分比
const PRESET_BUY_AMOUNT_OKB = 0.1; // 购买1个OKB

// ===================================================

// 连接区块链
async function connectToBlockchain() {
  try {
    const provider = new ethers.JsonRpcProvider(RPC_URL);
    const network = await provider.getNetwork();
    console.log(`✅ 已连接XLayer主网（链ID:${network.chainId}）`);
    
    const wallet = new ethers.Wallet(PRIVATE_KEY, provider);
    console.log(`✅ 钱包地址: ${wallet.address}`);
    
    return { provider, wallet };
  } catch (error) {
    console.error(`❌ 连接区块链失败: ${error.message}`);
    throw error;
  }
}

// 获取代币余额
async function getTokenBalance(wallet, tokenAddress, tokenName = "代币") {
  try {
    const tokenAbi = ["function balanceOf(address account) external view returns (uint256)"];
    const tokenContract = new ethers.Contract(tokenAddress, tokenAbi, wallet);
    const balanceWei = await tokenContract.balanceOf(wallet.address);
    return ethers.formatEther(balanceWei);
  } catch (error) {
    console.error(`❌ 获取${tokenName}余额出错: ${error.message}`);
    return "0.0";
  }
}

// 检查授权额度
async function checkAllowance(wallet, tokenAddress, owner, spender) {
  try {
    const tokenAbi = ["function allowance(address owner, address spender) external view returns (uint256)"];
    const tokenContract = new ethers.Contract(tokenAddress, tokenAbi, wallet);
    const allowance = await tokenContract.allowance(owner, spender);
    return allowance;
  } catch (error) {
    console.error(`❌ 检查授权出错: ${error.message}`);
    return ethers.parseEther("0");
  }
}

// 地址处理函数
function processAddress(address) {
  try {
    return ethers.getAddress(address);
  } catch (error) {
    const cleanAddress = address.toLowerCase().replace('0x', '');
    if (/^[0-9a-f]{40}$/.test(cleanAddress)) {
      return '0x' + cleanAddress;
    }
    throw new Error(`无效的地址格式: ${address}`);
  }
}

// 检查地址有效性
function isValidAddress(address) {
  return /^0x[0-9a-fA-F]{40}$/.test(address);
}

// ===================== 功能1: 直接快速购买代币 =====================
async function directBuyToken(okbAmount = PRESET_BUY_AMOUNT_OKB) {
  console.log(`🚀 启动快速购买模式...`);
  const startTime = Date.now();
  
  try {
    // 1. 连接区块链
    const { wallet } = await connectToBlockchain();
    
    // 2. 准备购买参数
    const buyAmountWei = ethers.parseEther(okbAmount.toString());
    const gasPrice = ethers.parseUnits(DEFAULT_GAS_PRICE_GWEI.toString(), "gwei");
    
    // 3. 直接购买（跳过交互式询问，使用最快速度）
    console.log(`💸 正在用 ${okbAmount} OKB 购买代币...`);
    console.log(`⛽ 使用Gas价格: ${DEFAULT_GAS_PRICE_GWEI} Gwei`);
    
    // 设置交易路径：OKB -> 目标代币
    const path = [OKB_CONTRACT_ADDRESS, TARGET_TOKEN_ADDRESS];
    
    // 计算最小输出数量（带滑点）- 优化后的安全计算方式
    let amountOutMin;
    try {
      const routerAbi = ["function getAmountsOut(uint amountIn, address[] memory path) public view returns (uint[] memory amounts)"];
      const routerContract = new ethers.Contract(POTATO_SWAP_ROUTER_ADDRESS, routerAbi, wallet);
      const amounts = await routerContract.getAmountsOut(buyAmountWei, path);
      
      // 使用ethers.js的BigNumber安全计算滑点
      const slippageNumerator = ethers.parseUnits((100 - SLIPPAGE_PERCENTAGE).toString(), 2);
      const slippageDenominator = ethers.parseUnits("100", 2);
      
      // 使用BigNumber的乘法和除法方法
      amountOutMin = amounts[1].mul(slippageNumerator).div(slippageDenominator);
      
      console.log(`📈 预计可获得: ${ethers.formatEther(amounts[1])} 目标代币`);
    } catch (estimationError) {
      console.warn(`⚠️  无法预估输出数量: ${estimationError.message}`);
      amountOutMin = ethers.parseEther("0.000000000000000001"); // 使用最小的可表示值
    }
    
    // 设置过期时间（20分钟）
    const deadline = Math.floor(Date.now() / 1000) + 60 * 20;
    
    // 4. 执行购买交易
    const routerAbi = ["function swapExactTokensForTokens(uint amountIn, uint amountOutMin, address[] calldata path, address to, uint deadline) external returns (uint[] memory amounts)"];
    const routerContract = new ethers.Contract(POTATO_SWAP_ROUTER_ADDRESS, routerAbi, wallet);
    
    // 直接发送交易，不等待授权确认
    const buyTx = await routerContract.swapExactTokensForTokens(
      buyAmountWei,
      amountOutMin,
      path,
      wallet.address,
      deadline,
      {
        gasLimit: GAS_LIMIT,
        gasPrice: gasPrice
      }
    );
    
    console.log(`✅ 购买交易已发送！哈希: ${buyTx.hash}`);
    console.log(`🔍 查看进度: https://scan.xlayer.tech/tx/${buyTx.hash}`);
    
    // 等待交易确认
    console.log(`⌛ 等待交易确认...`);
    const buyReceipt = await buyTx.wait();
    
    const endTime = Date.now();
    const timeSpent = ((endTime - startTime) / 1000).toFixed(2);
    
    if (buyReceipt.status === 1) {
      console.log(`\n🎉 购买成功！`);
      console.log(`📜 交易哈希: ${buyTx.hash}`);
      console.log(`⏱️  购买花费时间: ${timeSpent} 秒`);
      
      // 查询购买后的余额
      const tokenBalance = await getTokenBalance(wallet, TARGET_TOKEN_ADDRESS, "目标代币");
      console.log(`💳 购买后目标代币余额: ${tokenBalance}`);
    } else {
      console.log(`\n❌ 购买失败，交易被Revert`);
      console.log(`⏱️  购买花费时间: ${timeSpent} 秒`);
      console.log(`🔍 可能原因: 授权不足、余额不足、滑点设置过低或合约不兼容`);
    }
    
  } catch (error) {
    const endTime = Date.now();
    const timeSpent = ((endTime - startTime) / 1000).toFixed(2);
    console.error(`\n❌ 购买过程出错: ${error.message}`);
    console.log(`⏱️  购买花费时间: ${timeSpent} 秒`);
    console.log(`💡 解决方案: 确保已授权OKB给PotatoSwap，检查余额是否充足，或尝试提高Gas价格`);
  } finally {
    // 交易完成后重新显示菜单
    setTimeout(() => {
      showMenu();
    }, 1000);
  }
}

// ===================== 功能2: 对PotatoSwap授权OKB =====================
async function approveOKBToPotatoSwap() {
  console.log(`🔑 正在对PotatoSwap授权OKB...`);
  
  try {
    // 连接区块链
    const { wallet } = await connectToBlockchain();
    
    // 创建OKB合约实例
    const okbAbi = ["function approve(address spender, uint256 amount) external returns (bool)"];
    const okbContract = new ethers.Contract(OKB_CONTRACT_ADDRESS, okbAbi, wallet);
    
    // 设置Gas价格
    const gasPrice = ethers.parseUnits(DEFAULT_GAS_PRICE_GWEI.toString(), "gwei");
    
    // 授权无限额度
    const approveAmount = ethers.MaxUint256; // 无限授权
    
    // 发送授权交易
    const approveTx = await okbContract.approve(
      POTATO_SWAP_ROUTER_ADDRESS,
      approveAmount,
      {
        gasLimit: GAS_LIMIT,
        gasPrice: gasPrice
      }
    );
    
    console.log(`✅ 授权交易已发送！哈希: ${approveTx.hash}`);
    console.log(`🔍 查看进度: https://scan.xlayer.tech/tx/${approveTx.hash}`);
    
    // 等待交易确认
    const approveReceipt = await approveTx.wait();
    
    if (approveReceipt.status === 1) {
      console.log(`🎉 OKB授权成功！`);
      
      // 显示当前授权状态
      const currentAllowance = await checkAllowance(wallet, OKB_CONTRACT_ADDRESS, wallet.address, POTATO_SWAP_ROUTER_ADDRESS);
      console.log(`📊 当前授权额度: ${ethers.formatEther(currentAllowance)} OKB`);
    } else {
      console.log(`❌ OKB授权失败`);
    }
    
  } catch (error) {
    console.error(`❌ OKB授权过程出错: ${error.message}`);
  } finally {
    // 完成后重新显示菜单
    setTimeout(() => {
      showMenu();
    }, 1000);
  }
}

// ===================== 功能3: 对PotatoSwap授权目标代币 =====================
async function approveTargetTokenToPotatoSwap() {
  console.log(`🔑 正在对PotatoSwap授权目标代币...`);
  
  try {
    // 连接区块链
    const { wallet } = await connectToBlockchain();
    
    // 创建目标代币合约实例
    const tokenAbi = ["function approve(address spender, uint256 amount) external returns (bool)"];
    const tokenContract = new ethers.Contract(TARGET_TOKEN_ADDRESS, tokenAbi, wallet);
    
    // 设置Gas价格
    const gasPrice = ethers.parseUnits(DEFAULT_GAS_PRICE_GWEI.toString(), "gwei");
    
    // 授权无限额度
    const approveAmount = ethers.MaxUint256;
    
    // 发送授权交易
    const approveTx = await tokenContract.approve(
      POTATO_SWAP_ROUTER_ADDRESS,
      approveAmount,
      {
        gasLimit: GAS_LIMIT,
        gasPrice: gasPrice
      }
    );
    
    console.log(`✅ 授权交易已发送！哈希: ${approveTx.hash}`);
    console.log(`🔍 查看进度: https://scan.xlayer.tech/tx/${approveTx.hash}`);
    
    // 等待交易确认
    const approveReceipt = await approveTx.wait();
    
    if (approveReceipt.status === 1) {
      console.log(`🎉 目标代币授权成功！`);
    } else {
      console.log(`❌ 目标代币授权失败`);
    }
    
  } catch (error) {
    console.error(`❌ 目标代币授权过程出错: ${error.message}`);
  } finally {
    // 完成后重新显示菜单
    setTimeout(() => {
      showMenu();
    }, 1000);
  }
}

// ===================== 功能4: 查询余额 =====================
async function checkBalances() {
  console.log(`💰 正在查询余额...`);
  
  try {
    // 连接区块链
    const { wallet } = await connectToBlockchain();
    
    // 查询OKB余额
    const okbBalance = await getTokenBalance(wallet, OKB_CONTRACT_ADDRESS, "OKB");
    
    // 查询目标代币余额
    const targetTokenBalance = await getTokenBalance(wallet, TARGET_TOKEN_ADDRESS, "目标代币");
    
    // 查询钱包的原生代币余额
    const nativeBalance = ethers.formatEther(await wallet.provider.getBalance(wallet.address));
    
    // 显示余额信息
    console.log(`\n📊 余额信息:`);
    console.log(`   钱包地址: ${wallet.address}`);
    console.log(`   原生代币余额: ${nativeBalance} XLayer`);
    console.log(`   OKB余额: ${okbBalance} OKB`);
    console.log(`   目标代币余额: ${targetTokenBalance}`);
    
  } catch (error) {
    console.error(`❌ 查询余额过程出错: ${error.message}`);
  } finally {
    // 完成后重新显示菜单
    setTimeout(() => {
      showMenu();
    }, 1000);
  }
}

// ===================== 功能5: 出售全部目标代币 =====================
async function sellAllTargetTokens() {
  console.log(`💹 正在出售全部目标代币...`);
  
  try {
    // 连接区块链
    const { wallet } = await connectToBlockchain();
    
    // 查询目标代币余额
    const tokenBalance = await getTokenBalance(wallet, TARGET_TOKEN_ADDRESS, "目标代币");
    const tokenBalanceWei = ethers.parseEther(tokenBalance);
    
    if (tokenBalanceWei === 0n) {
      console.log(`⚠️  目标代币余额为0，无需出售`);
      // 完成后重新显示菜单
      setTimeout(() => {
        showMenu();
      }, 1000);
      return;
    }
    
    console.log(`📤 出售数量: ${tokenBalance} 目标代币`);
    
    // 设置Gas价格
    const gasPrice = ethers.parseUnits(DEFAULT_GAS_PRICE_GWEI.toString(), "gwei");
    
    // 设置交易路径: 目标代币 -> OKB
    const path = [TARGET_TOKEN_ADDRESS, OKB_CONTRACT_ADDRESS];
    
    // 计算最小输出数量（带滑点）
    let amountOutMin;
    try {
      const routerAbi = ["function getAmountsOut(uint amountIn, address[] memory path) public view returns (uint[] memory amounts)"];
      const routerContract = new ethers.Contract(POTATO_SWAP_ROUTER_ADDRESS, routerAbi, wallet);
      const amounts = await routerContract.getAmountsOut(tokenBalanceWei, path);
      const slippageMultiplier = (100 - SLIPPAGE_PERCENTAGE) / 100;
      amountOutMin = Math.floor(Number(amounts[1]) * slippageMultiplier);
      console.log(`📉 预计可获得: ${ethers.formatEther(amounts[1])} OKB`);
    } catch (estimationError) {
      console.warn(`⚠️  无法预估输出数量: ${estimationError.message}`);
      amountOutMin = 1; // 最小可能值
    }
    
    // 设置过期时间
    const deadline = Math.floor(Date.now() / 1000) + 60 * 20;
    
    // 执行出售交易
    const routerAbi = ["function swapExactTokensForTokens(uint amountIn, uint amountOutMin, address[] calldata path, address to, uint deadline) external returns (uint[] memory amounts)"];
    const routerContract = new ethers.Contract(POTATO_SWAP_ROUTER_ADDRESS, routerAbi, wallet);
    
    const sellTx = await routerContract.swapExactTokensForTokens(
      tokenBalanceWei,
      amountOutMin,
      path,
      wallet.address,
      deadline,
      {
        gasLimit: GAS_LIMIT,
        gasPrice: gasPrice
      }
    );
    
    console.log(`✅ 出售交易已发送！哈希: ${sellTx.hash}`);
    console.log(`🔍 查看进度: https://scan.xlayer.tech/tx/${sellTx.hash}`);
    
    // 等待交易确认
    const sellReceipt = await sellTx.wait();
    
    if (sellReceipt.status === 1) {
      console.log(`🎉 出售成功！`);
      // 查询出售后的OKB余额
      const newOkbBalance = await getTokenBalance(wallet, OKB_CONTRACT_ADDRESS, "OKB");
      console.log(`💳 出售后OKB余额: ${newOkbBalance} OKB`);
    } else {
      console.log(`❌ 出售失败，交易被Revert`);
      console.log(`💡 可能原因: 授权不足、流动性不足或滑点设置过低`);
    }
    
  } catch (error) {
    console.error(`❌ 出售过程出错: ${error.message}`);
  } finally {
    // 完成后重新显示菜单
    setTimeout(() => {
      showMenu();
    }, 1000);
  }
}

// 显示菜单
function showMenu() {
  console.log(`\n🚀 PotatoSwap交易工具`);
  console.log(`=====================`);
  console.log(`1. 快速购买代币（使用预设数量: ${PRESET_BUY_AMOUNT_OKB} OKB）`);
  console.log(`2. 授权OKB给PotatoSwap`);
  console.log(`3. 授权目标代币给PotatoSwap`);
  console.log(`4. 查询余额`);
  console.log(`5. 出售全部目标代币`);
  console.log(`0. 退出程序`);
  console.log(`\n请输入命令编号: `);
  
  // 等待用户输入
  rl.question('', async (answer) => {
    // 根据用户输入执行相应功能
    switch (answer.trim()) {
      case '1':
        await directBuyToken();
        break;
      case '2':
        await approveOKBToPotatoSwap();
        break;
      case '3':
        await approveTargetTokenToPotatoSwap();
        break;
      case '4':
        await checkBalances();
        break;
      case '5':
        await sellAllTargetTokens();
        break;
      case '0':
        console.log("👋 感谢使用，再见！");
        rl.close();
        process.exit(0);
        break;
      default:
        console.log("❌ 无效的命令，请输入0-5之间的数字");
        showMenu(); // 重新显示菜单
        break;
    }
  });
}

// 主函数
async function main() {
  // 验证地址
  if (!isValidAddress(OKB_CONTRACT_ADDRESS) || 
      !isValidAddress(TARGET_TOKEN_ADDRESS) || 
      !isValidAddress(POTATO_SWAP_ROUTER_ADDRESS)) {
    console.error("❌ 无效的合约地址，请检查配置");
    process.exit(1);
  }
  
  // 显示初始菜单
  showMenu();
}

// 启动程序
main().catch(err => {
  console.error("❌ 程序执行出错:", err);
  rl.close();
  process.exit(1);
});