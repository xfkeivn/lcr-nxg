*** Settings ***
    Documentation        验证 gateway.dbc 中 ClimateMsg.ACCompressor（压缩机状态）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN ClimateMsg.ACCompressor 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 ClimateMsg.ACCompressor（压缩机状态）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_026] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / ClimateMsg (0x105)
    [Teardown]    Log    [TC_CAN_026] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.ClimateMsg.ACCompressor
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.ClimateMsg}    ${CAN.Gateway.ClimateMsg.ACCompressor}    >= 0
    Log    CAN.Gateway.ClimateMsg.ACCompressor 断言通过: >= 0

*** Keywords ***
