*** Settings ***
    Documentation        验证 gateway.dbc 中 ClimateMsg.DefrostActive（除霜激活）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN ClimateMsg.DefrostActive 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 ClimateMsg.DefrostActive（除霜激活）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_028] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / ClimateMsg (0x105)
    [Teardown]    Log    [TC_CAN_028] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.ClimateMsg.DefrostActive
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.ClimateMsg}    ${CAN.Gateway.ClimateMsg.DefrostActive}    >= 0
    Log    CAN.Gateway.ClimateMsg.DefrostActive 断言通过: >= 0

*** Keywords ***
