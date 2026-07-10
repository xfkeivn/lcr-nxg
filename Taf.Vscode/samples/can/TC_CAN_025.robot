*** Settings ***
    Documentation        验证 gateway.dbc 中 ClimateMsg.CabinTemp（ cabin温度）信号值 >= -40
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN ClimateMsg.CabinTemp 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 ClimateMsg.CabinTemp（ cabin温度）信号值 >= -40
    [Setup]    Run Keywords    Log    [TC_CAN_025] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / ClimateMsg (0x105)
    [Teardown]    Log    [TC_CAN_025] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.ClimateMsg.CabinTemp
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.ClimateMsg}    ${CAN.Gateway.ClimateMsg.CabinTemp}    >= -40
    Log    CAN.Gateway.ClimateMsg.CabinTemp 断言通过: >= -40

*** Keywords ***
